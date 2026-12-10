"""Local integration: authenticated MP4 PUT -> R2 object -> signed public media GET."""
import json
import os
import subprocess
import tempfile
import urllib.request
import urllib.error
from pathlib import Path

BASE=os.environ.get("CONTENTTOOL_TEST_BASE","http://127.0.0.1:8794")
TOKEN="ci-local-token"
def request(path,method="GET",body=None,headers=None):
    req=urllib.request.Request(BASE+path,data=body,method=method,headers=headers or {})
    with urllib.request.urlopen(req,timeout=40) as response:
        return response.read()

def post(path,body):
    return json.loads(request(path,"POST",json.dumps(body).encode(),{"Authorization":"Bearer "+TOKEN,"Content-Type":"application/json"}))

health=json.loads(request("/health"))
assert health["publishingEnabled"] is False and health["adminConfigured"] is True,health
assert health["storageConfigured"] is True,health

def expect_denied(path,method="GET",payload=None,headers=None,expected=401):
    try:
        request(path,method,payload,headers or {})
        raise AssertionError("Protected endpoint should not be accessible")
    except urllib.error.HTTPError as exc:
        assert exc.code==expected,(path,exc.code)

expect_denied("/api/dashboard")
expect_denied("/api/process/claim","POST",b"{}",{"Content-Type":"application/json"})
expect_denied("/api/dashboard",headers={"Authorization":"Bearer bad-token"})
expect_denied("/api/publish/create","POST",b"{}",{"Authorization":"Bearer "+TOKEN,"Content-Type":"application/json"},403)

created=post("/api/sources",{"url":"https://www.instagram.com/reel/CIowned12345/","usageBasis":"owned","title":"CI owned video"})
assert created["ok"],created
queued=post("/api/process/create",{"sourceId":"instagram:reel:CIowned12345","mode":"short","clipCount":1,"seconds":30})
assert queued["ok"],queued
job=post("/api/process/claim",{})["job"]
assert job["id"]==queued["id"]
with tempfile.TemporaryDirectory() as tmp:
    mp4=Path(tmp)/"synthetic.mp4"
    subprocess.run(["ffmpeg","-y","-hide_banner","-loglevel","error","-f","lavfi",
                    "-i","testsrc2=size=160x90:rate=12","-t","1",
                    "-c:v","libx264","-pix_fmt","yuv420p",str(mp4)],check=True)
    fake_mp4=mp4.read_bytes()
assert len(fake_mp4)>1024
uploaded=json.loads(request("/api/media/"+job["id"]+"/1","PUT",fake_mp4,{"Authorization":"Bearer "+TOKEN,"Content-Type":"video/mp4","Content-Length":str(len(fake_mp4)),"X-Job-Lease":job["lease"]}))
assert uploaded["ok"],uploaded
preview=post("/api/publish/prepare",{"jobId":job["id"],"clipIndex":1,"caption":"Owned GTA gameplay test"})
assert preview["ok"] and not preview["instagramEnabled"],preview
from urllib.parse import urlsplit
signed=urlsplit(preview["videoUrl"])
actual=request(signed.path+"?"+signed.query)
assert actual==fake_mp4,(len(actual),len(fake_mp4))
headers=urllib.request.Request(BASE+signed.path+"?"+signed.query,method="HEAD")
with urllib.request.urlopen(headers,timeout=30) as response:
    assert int(response.headers.get("Content-Length"))==len(fake_mp4)
range_req=urllib.request.Request(BASE+signed.path+"?"+signed.query,headers={"Range":"bytes=0-99"})
with urllib.request.urlopen(range_req,timeout=30) as response:
    assert response.status==206
    assert response.read()==fake_mp4[:100]

try:
    request(signed.path+"?expires=9999999999&sig=bad")
    raise AssertionError("Unsigned media accessible")
except urllib.error.HTTPError as err:
    assert err.code==404
from datetime import datetime,timezone,timedelta
day=(datetime.now(timezone.utc)+timedelta(days=3, hours=5, minutes=30)).date().isoformat()
report=json.loads(request("/api/pipeline/report?date="+day,headers={"Authorization":"Bearer "+TOKEN}))
assert report["ok"] and report["inventory"]["storedClips"]==1,report
assert report["inventory"]["eligibleClips"]==1,report
scheduled=post("/api/pipeline/draft",{"date":day})
assert scheduled["ok"] and scheduled["created"]==1,scheduled
repeat=post("/api/pipeline/draft",{"date":day})
assert repeat["ok"] and repeat["created"]==0,repeat
summary=json.loads(request("/api/dashboard",headers={"Authorization":"Bearer "+TOKEN}))
assert len(summary["pipelineQueue"])==1,summary["pipelineQueue"]
assert summary["pipelineQueue"][0]["status"]=="draft",summary["pipelineQueue"]
assert not summary["configured"]["publisher"]
done=post("/api/process/finish",{"id":job["id"],"lease":job["lease"],"ok":True,"detail":"Uploaded in local test"})
assert done["ok"],done
print("Local R2 object upload, signed media download, authorization and job lifecycle passed")
