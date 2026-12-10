const origin = "https://gta-contenttool.harshrathore1640.workers.dev";
async function get(path,options={},expected=200){
 const result=await fetch(origin+path,{redirect:"error",signal:AbortSignal.timeout(25000),...options});
 if(result.status!==expected)throw Error(path+" expected "+expected+" got "+result.status);
 return result;
}
const health=await (await get("/health")).json();
if(health?.ok!==true||health.service!=="gta-contenttool"||health.adminConfigured!==true||health.publishingEnabled!==false||health.storageConfigured!==false)
 throw Error("Live health not ready, publishing unsafe or required admin secret missing: "+JSON.stringify(health));
await get("/api/dashboard",{},401);
await get("/api/dashboard",{headers:{Authorization:"Bearer definitely-not-the-real-token"}},401);
await get("/api/process/claim",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"},401);
await get("/media/clips/invalid/01.mp4",{},404);
const dashboard=await (await get("/")).text();
if(!dashboard.includes("ContentTool"))throw Error("Live dashboard HTML missing");
const editor=await (await get("/editor/")).text();
if(!editor.includes("Two-Pipeline Video Editor"))throw Error("Live video editor missing");
for(const path of ["/editor/editor.js","/editor/ffmpeg-worker.js"]){
 const resp=await get(path);
 const body=await resp.text();
 if(body.length<1000)throw Error(path+" is empty");
}
console.log("Live production: healthy, admin secret configured, publishing/storage disabled, API unauthorized access blocked, dashboard/editor/assets available.");
