export const dashboardHtml = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ContentTool — GTA 6 Studio</title>
<style>
:root{font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#edf0f8;background:#090d16;color-scheme:dark}
*{box-sizing:border-box}body{margin:0}button,input,textarea{font:inherit}button{cursor:pointer}a{color:#a6beff}
.shell{display:flex;min-height:100vh}.sidebar{width:245px;background:#0f1421;border-right:1px solid #262d40;padding:28px 17px;display:flex;flex-direction:column;gap:12px}.brand{font-size:23px;font-weight:850;letter-spacing:-.9px;padding:8px 11px 22px}.brand span{color:#a784ff}.sideitem{border-radius:10px;padding:13px 14px;color:#adb6ce}.sideitem.active{background:#212440;color:#eae6ff;font-weight:700}.foot{margin-top:auto;font-size:12px;color:#75809b;line-height:1.7;padding:13px}.main{flex:1;max-width:1550px;padding:36px 40px 60px;margin:auto;min-width:0}.top{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:28px;flex-wrap:wrap}h1{font-size:30px;letter-spacing:-1.1px;margin:0 0 6px}.sub{color:#9aa5bf;font-size:14px}.chip{border:1px solid #35415d;color:#b2bfda;font-size:12px;padding:8px 12px;border-radius:50px}.green{color:#5bd6a6}.warning{color:#f4b36a}.metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px}.metric,.panel{background:#131a2a;border:1px solid #293149;border-radius:17px}.metric{padding:21px}.metric label{display:block;color:#8f9bb3;font-size:13px;margin-bottom:9px}.metric strong{font-size:29px;letter-spacing:-1px}.metric small{display:block;color:#78879e;margin-top:9px}.layout{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(300px,1fr);gap:18px;margin-top:20px}.panel{padding:23px;min-width:0}.panel h2{font-size:18px;letter-spacing:-.4px;margin:0 0 6px}.desc{font-size:13px;color:#93a0b9;margin-bottom:20px}.buttons{display:flex;gap:9px;flex-wrap:wrap}.btn{border:1px solid #3a4865;background:#252e44;color:white;border-radius:9px;padding:10px 14px;font-size:13px;font-weight:700}.btn.primary{background:#7455ea;border-color:#7455ea}.btn:hover{filter:brightness(1.13)}.btn:disabled{opacity:.5;cursor:not-allowed}.item{display:flex;align-items:center;gap:12px;padding:14px 0;border-top:1px solid #273047}.thumb{width:86px;height:57px;object-fit:cover;border-radius:8px;background:#20283b;flex-shrink:0}.itembody{flex:1;min-width:0}.itembody b{font-size:13px;line-height:1.35;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.itembody small{font-size:12px;color:#8f9cb6}.score{font-weight:800;color:#5bd6a6;font-size:15px}.tag{display:inline-block;font-size:11px;background:#252c43;border-radius:20px;padding:5px 8px;color:#afbde1}.stack{display:grid;gap:13px}.status{display:flex;justify-content:space-between;gap:10px;font-size:13px;border-bottom:1px solid #283148;padding-bottom:11px}.status:last-child{border:0}.alert{padding:14px 16px;border:1px solid #685338;background:#30271e;border-radius:10px;color:#efc28c;font-size:13px;line-height:1.5;margin:18px 0}.empty{padding:28px 15px;color:#8c98b3;text-align:center;border:1px dashed #33405c;border-radius:12px;font-size:13px}.field{background:#0e1422;color:#f1f4ff;border:1px solid #3c4761;border-radius:9px;padding:11px 12px;width:100%;margin:6px 0 12px;outline:0}.field:focus{border-color:#957cff}.tiny{font-size:12px;color:#8f9bb3}.run{margin:8px 0;color:#bec6da;font-size:12px;overflow-wrap:anywhere}.wrap{word-break:break-word}.hidden{display:none}
@media(max-width:1050px){.sidebar{width:180px}.main{padding:25px}.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.layout{grid-template-columns:1fr}}
@media(max-width:650px){.sidebar{display:none}.main{padding:22px 13px}.metrics{gap:10px}.metric{padding:16px}.panel{padding:17px}.thumb{width:62px;height:49px}.item{gap:8px}.top h1{font-size:25px}}
</style></head><body><div class="shell"><aside class="sidebar"><div class="brand">CONTENT<span>TOOL</span></div><div class="sideitem active">◈ &nbsp; Overview</div><a class="sideitem" href="/editor/" style="text-decoration:none;display:block">✂ &nbsp; Browser video editor</a><div class="sideitem">⌕ &nbsp; Trend research</div><div class="sideitem">✎ &nbsp; Content ideas</div><div class="sideitem">▤ &nbsp; Schedule planner</div><div class="sideitem">◉ &nbsp; Integrations</div><div class="foot">GTA 6 creator studio<br>Cloudflare Free-first<br>Phase 1 development build</div></aside><main class="main">
<div class="top"><div><h1>GTA 6 Content Studio</h1><a href="/editor/" style="display:inline-block;margin-top:8px">Open free video editor →</a><div class="sub">Explore gaming trends, plan reels and prepare your daily publishing pipeline.</div></div><span class="chip">● &nbsp; Publishing disabled · Research mode</span></div>
<div class="metrics"><div class="metric"><label>Research videos</label><strong id="mResearch">—</strong><small>Actual YouTube API results</small></div><div class="metric"><label>Content ideas</label><strong id="mIdeas">—</strong><small>Added to your queue</small></div><div class="metric"><label>Scheduled plans</label><strong id="mPlanned">—</strong><small>Not yet posted</small></div><div class="metric"><label>Daily target</label><strong>10</strong><small>Reels per day (goal)</small></div></div>
<div id="feedback" class="alert">Connect your Admin Token to view the dashboard. YouTube trend discovery requires a separate official YouTube Data API key.</div>
<div class="layout">
<section class="panel"><h2>Daily automation · 5 + 5</h2><div class="desc">Paste links from WhatsApp or any other source. No YouTube Data API required for manual submission.</div><label class="tiny" for="batchShort">Five Shorts / Reels links</label><textarea class="field" id="batchShort" rows="5" placeholder="One link per line"></textarea><label class="tiny" for="batchLong">One to five YouTube long-video links</label><textarea class="field" id="batchLong" rows="5" placeholder="One link per line"></textarea><label class="tiny" for="batchUsage">Usage basis for this batch</label><select class="field" id="batchUsage"><option value="">Select usage basis</option><option value="owned">Owned</option><option value="licensed">Licensed</option><option value="creator-permitted">Creator permitted</option></select><button class="btn primary" id="batchSubmit">Queue 10 reels</button><div id="batchResult" class="tiny"></div></section><section class="panel"><h2>Trending research</h2><div class="desc">YouTube metadata and heuristic viral ranking. These are research references, not downloadable media.</div><div class="buttons" style="margin-bottom:17px"><button class="btn primary" id="discover">↻ &nbsp; Discover GTA 6 videos</button><button class="btn" id="reload">Refresh</button></div><div id="researchSetup" class="alert">YouTube Data API is not connected. Automatic trend discovery requires a Google Cloud YouTube Data API v3 key, saved as Cloudflare Worker secret <code>YOUTUBE_API_KEY</code>. Until then, you can find videos on YouTube manually and import their links below; video editing does not require this key. <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noopener noreferrer">Enable YouTube Data API</a> · <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener noreferrer">Create API key</a></div><div id="research" class="empty">No research results yet. Manual source imports remain available.</div></section>
<section class="stack"><section class="panel"><h2>Agent connections</h2><div class="desc">Live integration status</div><div class="stack"><div class="status"><span>YouTube Data API</span><b id="sYouTube" class="warning">Not configured</b></div><div class="status"><span>Persistent agent storage</span><b class="green">Cloudflare DO</b></div><div class="status"><span>Automated trend research</span><b class="green">Cron configured</b></div><div class="status"><span>Instagram publishing</span><b class="warning">Not connected</b></div><div class="status"><span>FFmpeg editor</span><b class="warning">Not connected</b></div></div></section>
<section class="panel"><h2>Admin access</h2><div class="desc">Enter your Cloudflare Worker ADMIN_TOKEN. It stays in this browser tab.</div><input id="token" type="password" class="field" placeholder="Admin token" autocomplete="off"><button id="connect" class="btn primary">Connect dashboard</button><p class="tiny">Do not use this token on an untrusted device.</p></section>
<section class="panel"><h2>Recent research runs</h2><div id="runs" class="empty">No research runs yet.</div></section></section></div>
<div class="layout"><section class="panel"><h2>Video source library</h2>
<div class="desc">Save real YouTube long videos, Shorts or Instagram references. YouTube information comes from the official API. A reference is not a downloaded file.</div>
<div id="sources" class="empty">No video sources imported yet.</div></section>
<section class="panel"><h2>Import a video source</h2><div class="desc">YouTube videos are looked up via the configured API; Instagram references require a title.</div>
<label class="tiny" for="sourceUrl">YouTube or Instagram URL</label><input id="sourceUrl" class="field" type="url" placeholder="https://www.youtube.com/watch?v=..." maxlength="2048">
<label class="tiny" for="sourceTitle">Title (Instagram only)</label><input id="sourceTitle" class="field" type="text" placeholder="Gameplay highlight" maxlength="240">
<label class="tiny" for="sourceUsage">Source usage information</label>
<select id="sourceUsage" class="field"><option value="review-needed">To review</option><option value="owned">My own recording</option><option value="licensed">Licensed media</option><option value="creator-permitted">Creator-permitted clip</option></select>
<button id="importSource" class="btn primary">Import reference</button><p class="tiny">Direct media files can be linked only from hostnames you explicitly allow in MEDIA_HOSTS. Linking does not download, edit or publish anything.</p>
</section></div>
<div class="layout"><section class="panel"><h2>Two video pipelines</h2>
<div class="desc">To immediately upload, edit and download, <a href="/editor/">open the browser video editor</a> and choose Upload from Laptop or Paste Video Link. YouTube/Instagram page links can be queued here but need a separately running Python/FFmpeg processor; Cloudflare Workers Free cannot encode them.</div>
<div class="stack">
<div class="panel"><h2>Pipeline A · Existing Shorts / Reels</h2><p class="tiny">Import an existing short video, crop it to 9:16 and export a new MP4.</p><label class="tiny">Source ID</label><input class="field" id="shortSource" placeholder="youtube:... or instagram:reel:..."><button id="queueShort" class="btn primary">Queue short-video edit</button></div>
<div class="panel"><h2>Pipeline B · Long gameplay → clips</h2><p class="tiny">Use a long gameplay video to extract several 15–60 second clip candidates.</p><label class="tiny">Source ID</label><input class="field" id="longSource" placeholder="youtube:..."><label class="tiny">Number of clips (1–10)</label><input class="field" id="longCount" type="number" min="1" max="10" value="5"><button id="queueLong" class="btn primary">Queue long-video clipping</button></div>
</div></section>
<section class="panel"><h2>FFmpeg processing queue</h2><div class="desc">Queued / claimed / rendered-local / failed. “Rendered-local” is not published to Instagram.</div><div id="processJobs" class="empty">No render jobs yet.</div></section></div>
<div class="layout"><section class="panel"><h2>Cloud media and Instagram publishing</h2>
<div class="desc">Stored clips appear here once the external processor uploads them. Publishing is disabled until you explicitly configure the required Meta credentials.</div>
<div id="mediaClips" class="empty">No uploaded MP4s found. Configure an eligible R2 bucket and enable processor uploads first.</div>
</section><section class="panel"><h2>Publishing safeguards</h2><div class="stack">
<div class="status"><span>Storage binding</span><b id="storageStatus">Unconfigured</b></div>
<div class="status"><span>Instagram account</span><b id="instagramStatus">Unconfigured</b></div>
<div class="status"><span>Real publishing</span><b id="publishingStatus">Disabled</b></div>
</div><p class="tiny">You can preview a prepared video URL and caption without posting. Creating a Meta container and publishing require explicit separate actions.</p></section></div>
<div class="layout"><section class="panel"><h2>Production readiness</h2>
<div class="desc">Live dependencies and uploaded clip inventory. No public posting from this panel.</div><div id="readiness" class="empty">Check readiness to identify blockers.</div>
<div class="buttons" style="margin-top:12px"><button id="checkPipeline" class="btn">Check readiness</button><button id="draftPipeline" class="btn primary">Draft daily video queue</button></div>
</section><section class="panel"><h2>Production queue</h2><div class="desc">Only uploaded MP4s can be scheduled; no placeholder videos.</div><div id="pipelineQueue" class="empty">No video drafts.</div></section></div>
<div class="layout"><section class="panel"><h2>Content idea queue</h2><div class="desc">Save content concepts and plan publication times. Planning does not publish to Instagram.</div><div class="buttons" style="margin-bottom:16px"><button class="btn primary" id="autoPlan">✦ &nbsp; Plan up to 10 ideas for a day</button></div><div id="ideas" class="empty">No saved ideas yet. Use “Add idea” on a research result.</div></section>
<section class="panel"><h2>Production settings</h2><div class="desc">Daily workflow target · India Standard Time</div><div class="stack"><div class="status"><span>Daily research checks</span><b>2</b></div><div class="status"><span>Draft planning / day</span><b>10</b></div><div class="status"><span>Publishing mode</span><b class="warning">Off</b></div><div class="status"><span>Auto-download</span><b class="warning">Off</b></div><div class="status"><span>Cloudflare paid services</span><b class="green">None enabled by app</b></div></div><div class="alert">Next phase: authorized footage import, editing benchmark and account-specific Instagram publishing.</div></section></div>
</main></div>
<script>
let token=sessionStorage.getItem("ct_admin")||""; document.getElementById("token").value=token;
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function alertMsg(m,ok=false){$("feedback").textContent=m;$("feedback").style.borderColor=ok?"#28634b":"#685338";$("feedback").style.background=ok?"#142920":"#30271e";$("feedback").style.color=ok?"#7de9b4":"#efc28c";}
async function api(url,method="GET",data){const res=await fetch(url,{method,headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},body:data?JSON.stringify(data):undefined});const out=await res.json();if(!res.ok)throw Error(out.error||"Request failed");return out}
function metric(id,value){$(id).textContent=String(value)}
function show(data){
const research=data.research||[],ideas=data.ideas||[];metric("mResearch",research.length);metric("mIdeas",ideas.length);metric("mPlanned",ideas.filter(i=>i.status==="planned").length);
$("sYouTube").textContent=data.configured.youtube?"Connected":"Not configured";$("sYouTube").className=data.configured.youtube?"green":"warning";
$("researchSetup").classList.toggle("hidden",Boolean(data.configured.youtube));$("discover").disabled=!data.configured.youtube;
$("research").className=research.length?"":"empty";
$("research").innerHTML=research.length?research.map(x=>'<div class="item"><img class="thumb" src="'+esc(x.thumbnail)+'" alt=""><div class="itembody"><b title="'+esc(x.title)+'">'+esc(x.title)+'</b><small>'+esc(x.channel)+' · '+Number(x.views).toLocaleString()+' views · <a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">View source</a></small></div><span class="score">'+x.score+'</span><button class="btn" data-add="'+esc(x.id)+'">+ Idea</button></div>').join("") : "No research results yet. You can import permitted YouTube links manually without the YouTube Data API.";
const jobs=data.processJobs||[];$("processJobs").className=jobs.length?"":"empty";
$("processJobs").innerHTML=jobs.length?jobs.map(j=>'<div class="item"><div class="itembody"><b>'+esc(j.mode==="short"?"Short/Reel edit":"Long video → "+j.clipCount+" clips")+'</b><small>'+esc(j.sourceId)+' · '+esc(j.status)+'</small><small> '+esc(j.detail)+'</small></div></div>').join(""):"No video jobs. Add a source first.";
const scheduledClips=data.pipelineQueue||[];
$("pipelineQueue").className=scheduledClips.length?"":"empty";
$("pipelineQueue").innerHTML=scheduledClips.length?scheduledClips.map(c=>'<div class="item"><div class="itembody"><b>'+esc(c.status)+' · Clip '+esc(c.clipIndex)+'</b><small>'+esc(c.jobId)+' · '+esc(new Date(c.scheduledAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"}))+'</small></div></div>').join(""):"No stored videos scheduled yet.";
const clips=data.mediaClips||[];
$("storageStatus").textContent=data.configured.storage?"Connected":"Unconfigured";
$("instagramStatus").textContent=data.configured.instagram?"Connected":"Unconfigured";
$("publishingStatus").textContent=data.configured.publisher?"Enabled":"Disabled";
$("mediaClips").className=clips.length?"":"empty";
$("mediaClips").innerHTML=clips.length?clips.map(c=>'<div class="item"><div class="itembody"><b>Clip '+esc(c.clipIndex)+' · '+esc(c.jobId)+'</b><small>'+esc(c.publishStatus)+' · '+Math.round(Number(c.size)/1024)+' KB'+(c.igMediaId?' · Instagram ID '+esc(c.igMediaId):'')+'</small></div><button class="btn" data-prepare="'+esc(c.jobId)+'" data-clip="'+esc(c.clipIndex)+'">Preview</button><button class="btn" data-download="'+esc(c.jobId)+'" data-clip="'+esc(c.clipIndex)+'">Download MP4</button><button class="btn" data-create-reel="'+esc(c.jobId)+'" data-clip="'+esc(c.clipIndex)+'">Create IG container</button><button class="btn" data-check-reel="'+esc(c.jobId)+'" data-clip="'+esc(c.clipIndex)+'">Check</button><button class="btn" data-confirm-reel="'+esc(c.jobId)+'" data-clip="'+esc(c.clipIndex)+'">Publish</button></div>').join(""):"No uploaded MP4s yet.";
const sources=data.sources||[];
$("sources").className=sources.length?"":"empty";
$("sources").innerHTML=sources.length?sources.map(x=>'<div class="item"><div class="itembody"><b>'+esc(x.title)+'</b><small>'+esc(x.platform)+' · '+esc(x.kind)+' · '+esc(x.usageBasis)+' · '+esc(x.mediaStatus)+' · <a href="'+esc(x.referenceUrl)+'" target="_blank" rel="noopener noreferrer">Original</a></small></div><button class="btn" data-media="'+esc(x.id)+'">Link file</button></div>').join(""):"No sources imported yet.";
$("ideas").className=ideas.length?"":"empty";
$("ideas").innerHTML=ideas.length?ideas.map(x=>'<div class="item"><div class="itembody"><b>'+esc(x.title)+'</b><small>'+esc(x.status)+(x.plannedAt?' · '+new Date(x.plannedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}):'')+'</small></div><button class="btn" data-plan="'+esc(x.id)+'">Plan</button></div>').join(""):"No content ideas. Add ideas from the research feed.";
$("runs").className=data.runs.length?"":"empty";$("runs").innerHTML=data.runs.length?data.runs.map(x=>'<div class="run">'+esc(x.status)+' · '+esc(x.info)+'<br><small>'+esc(x.createdAt)+'</small></div>').join(""):"No research runs yet.";
}
async function refresh(){if(!token){alertMsg("Enter your admin token to connect.");return;}try{show(await api("/api/dashboard"));alertMsg("Dashboard connected. Research data shown only when fetched from the YouTube API.",true)}catch(e){alertMsg(e.message)}}
$("connect").onclick=()=>{token=$("token").value.trim();sessionStorage.setItem("ct_admin",token);refresh()};
$("reload").onclick=refresh;
$("batchSubmit").onclick=async()=>{
 const button=$("batchSubmit");button.disabled=true;
 const links=id=>$(id).value.match(/https:\\/\\/[^\\s<>]+/g)||[];
 try{const r=await api("/api/batch","POST",{shorts:links("batchShort"),longs:links("batchLong"),usageBasis:$("batchUsage").value});
 $("batchResult").textContent=r.results?r.results.map(x=>x.url+" — "+(x.ok?"Queued":x.error)).join(" | "):r.error;
 await refresh();alertMsg(r.ok?"Batch queued. Rendering is not yet verified.":"Some links were not queued.",r.ok);
 }catch(e){alertMsg(e.message)}finally{button.disabled=false}
};
$("checkPipeline").onclick=async()=>{
 const day=new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"});
 try{const r=await api("/api/pipeline/report?date="+encodeURIComponent(day));if(!r.ok)throw Error(r.error);
 $("readiness").className="";
 $("readiness").innerHTML=r.stages.map(s=>'<div class="status"><span>'+esc(s.label)+'</span><b class="'+(s.status==="ready"?"green":"warning")+'" title="'+esc(s.reason)+'">'+esc(s.status)+'</b></div>').join("")+
 '<p class="tiny">'+r.inventory.storedClips+' stored MP4s · '+r.inventory.eligibleClips+' eligible unused clips · '+r.plan.missing+' empty daily slots</p>';
 alertMsg("Real configuration and clip inventory checked.",true)}catch(e){alertMsg(e.message)}
};
$("draftPipeline").onclick=async()=>{
 const day=prompt("Draft date YYYY-MM-DD (India time)",new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"}));
 if(!day)return;
 try{const r=await api("/api/pipeline/draft","POST",{date:day});if(!r.ok)throw Error(r.error);await refresh();alertMsg("Drafted "+r.created+" real clips. "+r.missing+" slots remain. No public posts.",true)}catch(e){alertMsg(e.message)}
};

async function queueVideo(mode){
 const sourceId=$(mode==="short"?"shortSource":"longSource").value.trim();
 const clipCount=mode==="short"?1:Number($("longCount").value);
 try{const r=await api("/api/process/create","POST",{sourceId,mode,clipCount,seconds:30});if(!r.ok)throw Error(r.error);await refresh();alertMsg(r.note,true)}catch(e){alertMsg(e.message)}
}
$("queueShort").onclick=()=>queueVideo("short");$("queueLong").onclick=()=>queueVideo("long");

$("importSource").onclick=async()=>{
 const button=$("importSource");button.disabled=true;
 try{const r=await api("/api/sources","POST",{url:$("sourceUrl").value.trim(),title:$("sourceTitle").value.trim(),usageBasis:$("sourceUsage").value});if(!r.ok)throw Error(r.error);await refresh();alertMsg("Imported "+r.platform+" reference. "+r.note,true);$("sourceUrl").value="";$("sourceTitle").value=""}catch(e){alertMsg(e.message)}finally{button.disabled=false}
};

$("autoPlan").onclick=async()=>{const today=new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"});const day=prompt("Enter the posting date (YYYY-MM-DD, India time)",today);if(!day)return;try{const r=await api("/api/plan-day","POST",{date:day});if(!r.ok)throw Error(r.error);await refresh();alertMsg("Created "+r.created+" draft posting plans. "+r.remaining+" slots still unfilled. No reels have been published.",true)}catch(e){alertMsg(e.message)}};

$("discover").onclick=async()=>{if($("discover").disabled){alertMsg("Configure Cloudflare secret YOUTUBE_API_KEY to enable live trend discovery.");return;}const button=$("discover");button.disabled=true;alertMsg("Researching YouTube...");try{const r=await api("/api/discover","POST");if(!r.ok)throw Error(r.error);await refresh();alertMsg("Discovery complete: "+r.found+" videos fetched.",true)}catch(e){alertMsg(e.message)}finally{button.disabled=false}};
document.addEventListener("click",async e=>{
 const download=e.target.closest("[data-download]");
 if(download){
  download.disabled=true;
  try{
   const id=download.dataset.download,index=download.dataset.clip;
   const res=await fetch("/api/clips/"+encodeURIComponent(id)+"/"+encodeURIComponent(index)+"/download",{headers:{Authorization:"Bearer "+token}});
   if(!res.ok){const out=await res.json();throw Error(out.error||"Download failed")}
   const url=URL.createObjectURL(await res.blob());const a=document.createElement("a");a.href=url;a.download="gta-"+id+"-"+index+".mp4";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   alertMsg("MP4 download started.",true);
  }catch(err){alertMsg(err.message)}finally{download.disabled=false}
  return;
 }
const add=e.target.closest("[data-add]"),plan=e.target.closest("[data-plan]"),media=e.target.closest("[data-media]");
const action=e.target.closest("[data-prepare],[data-create-reel],[data-check-reel],[data-confirm-reel]");
if(action){
 const jobId=action.dataset.prepare||action.dataset.createReel||action.dataset.checkReel||action.dataset.confirmReel;
 const clipIndex=Number(action.dataset.clip);
 const preview=!!action.dataset.prepare,create=!!action.dataset.createReel,check=!!action.dataset.checkReel,confirm=!!action.dataset.confirmReel;
 const caption=(preview||create)?prompt("Caption for the Reel","GTA gaming highlight 🎮 #GTA6 #Gaming"):undefined;
 if((preview||create)&&caption===null)return;
 if(create&&!window.confirm("Create the Instagram Reel container? This contacts Meta but does not publish."))return;
 if(confirm&&!window.confirm("Publish this Reel publicly to the connected Instagram account?"))return;
 const path=preview?"/api/publish/prepare":create?"/api/publish/create":check?"/api/publish/check":"/api/publish/confirm";
 try{
  const r=await api(path,"POST",{jobId,clipIndex,...(caption!==undefined?{caption}: {})});
  if(!r.ok)throw Error(r.error||"Request failed");
  await refresh();
  if(preview){alertMsg("Preview created; Instagram publishing not started. Signed video URL valid until "+r.expiresAt,true);}
  else alertMsg("Instagram operation completed: "+r.status,true);
 }catch(e){alertMsg(e.message)}
}
if(media){const mediaUrl=prompt("Enter an HTTPS video file URL from a hostname configured in MEDIA_HOSTS");if(!mediaUrl)return;try{const r=await api("/api/sources/media","POST",{sourceId:media.dataset.media,mediaUrl});if(!r.ok)throw Error(r.error);await refresh();alertMsg(r.note,true)}catch(e){alertMsg(e.message)}}

if(add){try{const r=await api("/api/ideas","POST",{researchId:add.dataset.add});if(!r.ok)throw Error(r.error);await refresh()}catch(e){alertMsg(e.message)}}
if(plan){const plannedAt=prompt("Enter publication date/time in ISO 8601 format, e.g. 2026-12-15T18:00:00+05:30");if(!plannedAt)return;const caption=prompt("Draft caption (optional)")||"";try{const r=await api("/api/plan","POST",{id:plan.dataset.plan,plannedAt,caption});if(!r.ok)throw Error(r.error);await refresh();alertMsg(r.note,true)}catch(e){alertMsg(e.message)}}
});
if(token)refresh();
</script></body></html>`;
