import {FFmpeg} from "@ffmpeg/ffmpeg";
import {fetchFile,toBlobURL} from "@ffmpeg/util";
import {makeClipPlan,ffmpegArgs,validateSource} from "./clipPlan.js";
import {validateUsage,verifyMp4Bytes,exportReport} from "./provenance.js";
import {renderHookImage} from "./hookOverlay.js";
import {classifyLink,fetchDirectVideo} from "./sourceInput.js";
const el=id=>document.getElementById(id);
let ffmpeg=null,clipLinks=[],previewLink="",reportLink="",sourceFile=null,inputMethod="upload";
function clearPreview(){
 if(previewLink)URL.revokeObjectURL(previewLink);
 previewLink="";sourceFile=null;el("preview").removeAttribute("src");el("preview").load();
}
function setSourceFile(file){
 if(previewLink)URL.revokeObjectURL(previewLink);
 sourceFile=file;
 previewLink=URL.createObjectURL(file);
 el("preview").src=previewLink;
 say("Loaded "+file.name+". Ready for browser editing.");
}
function setInputMethod(next){
 inputMethod=next;
 el("localInput").hidden=next!=="upload";
 el("linkInput").hidden=next!=="link";
 el("uploadTab").classList.toggle("active",next==="upload");
 el("linkTab").classList.toggle("active",next==="link");
 el("uploadTab").setAttribute("aria-pressed",String(next==="upload"));
 el("linkTab").setAttribute("aria-pressed",String(next==="link"));
 clearPreview();
 say(next==="upload"?"Choose a local video to edit.":"Paste an HTTPS video link, then choose Load link / queue video.");
}
el("uploadTab").addEventListener("click",()=>setInputMethod("upload"));
el("linkTab").addEventListener("click",()=>setInputMethod("link"));
const say=s=>{el("status").textContent=s;};
el("mode").addEventListener("change",()=>{el("countWrap").hidden=el("mode").value==="short";});
el("mode").dispatchEvent(new Event("change"));
el("origin").addEventListener("change",()=>{el("sourceUrlWrap").hidden=el("origin").value==="local";});
el("origin").dispatchEvent(new Event("change"));
el("file").addEventListener("change",()=>{const file=el("file").files?.[0];if(file)setSourceFile(file);else clearPreview();});
async function queuePlatformLink(kind,normalized){
 if(!el("rightsConfirm").checked)throw Error("Confirm you have permission to edit this footage.");
 const token=sessionStorage.getItem("ct_admin")||"";
 if(!token)throw Error("A processor job requires dashboard Admin access. First connect the dashboard with ADMIN_TOKEN.");
 const basis=el("usageBasis").value;
 const title=el("linkTitle").value.trim();
 if(kind==="instagram"&&!title)throw Error("Enter a title for this Instagram Reel.");
 const endpoint=async(path,body)=>{
  const res=await fetch(path,{method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(body)});
  const data=await res.json();if(!res.ok||!data.ok)throw Error(data.error||"The video processing request failed");
  return data;
 };
 let source=await endpoint("/api/sources",{url:normalized,usageBasis:basis,title}).catch(error=>{
  if(String(error.message).includes("already in the library"))throw Error("This link is already in the source library. Open the dashboard to queue it by Source ID.");
  throw error;
 });
 const mode=el("mode").value;
 const count=mode==="short"?1:Number(el("count").value);
 const seconds=Number(el("seconds").value);
 const job=await endpoint("/api/process/create",{sourceId:source.id,mode,clipCount:count,seconds});
 say("Queued "+job.id+". No clip is available yet: a separate Python/FFmpeg processor must be connected and running. Cloud storage is also required for browser downloads from processor jobs.");
}
el("loadLink").addEventListener("click",async()=>{
 const btn=el("loadLink");btn.disabled=true;
 try{
  const kind=classifyLink(el("videoLink").value);
  if(kind.kind==="direct"){
   const file=await fetchDirectVideo(kind.url,{onStatus:say});
   setSourceFile(file);
   el("origin").value="direct";el("origin").dispatchEvent(new Event("change"));
   el("sourceUrl").value=kind.url;
  }else{
   clearPreview();
   el("origin").value=kind.kind;el("origin").dispatchEvent(new Event("change"));
   el("sourceUrl").value=kind.url;
   await queuePlatformLink(kind.kind,kind.url);
  }
 }catch(error){say("Link error: "+(error?.message||String(error)));}
 finally{btn.disabled=false;}
});
async function loadEngine(){
 if(ffmpeg)return ffmpeg;
 say("Loading the free browser FFmpeg runtime. This can be a large initial download.");
 const engine=new FFmpeg();
 engine.on("log",({message})=>{if(message?.includes("time="))say(message.slice(-170));});
 const base="https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm";
 await engine.load({
  classWorkerURL:new URL("/editor/ffmpeg-worker.js",location.origin).href,
  coreURL:await toBlobURL(base+"/ffmpeg-core.js","text/javascript"),
  wasmURL:await toBlobURL(base+"/ffmpeg-core.wasm","application/wasm")
 });
 ffmpeg=engine;return engine;
}
el("export").addEventListener("click",async()=>{
 const btn=el("export");btn.disabled=true;
 try{
  const file=sourceFile,mode=el("mode").value;
  validateSource(file,mode);
  const provenance=validateUsage({origin:el("origin").value,reference:el("sourceUrl").value,usageBasis:el("usageBasis").value,confirmed:el("rightsConfirm").checked});
  const duration=el("preview").duration;
  const plan=makeClipPlan({mode,duration,start:Number(el("start").value),
   seconds:Number(el("seconds").value),count:mode==="short"?1:Number(el("count").value)});
  clipLinks.forEach(URL.revokeObjectURL);clipLinks=[];
  if(reportLink){URL.revokeObjectURL(reportLink);reportLink="";}
  el("report").hidden=true;el("outputs").replaceChildren();
  const outputRows=[];
  const engine=await loadEngine();
  const input="input."+((file.name.split(".").pop()||"mp4").replace(/[^a-z0-9]/gi,"").slice(0,5)||"mp4");
  say("Loading local input into FFmpeg memory...");
  await engine.writeFile(input,await fetchFile(file));
  const hookImage=el("hook").value.trim()?"hook.png":"";
  try{
   if(hookImage){say("Preparing on-device opening text image...");await engine.writeFile(hookImage,await renderHookImage(el("hook").value));}
   for(let i=0;i<plan.length;i++){
    const out="clip_"+String(i+1).padStart(2,"0")+".mp4";
    say("Rendering clip "+(i+1)+" of "+plan.length+"...");
    const exit=await engine.exec(ffmpegArgs(plan[i],input,out,hookImage));
    if(exit!==0)throw Error("FFmpeg returned code "+exit+". Try a smaller clip or different video.");
    const bytes=await engine.readFile(out);
    verifyMp4Bytes(bytes);
    const blob=new Blob([bytes],{type:"video/mp4"});
    outputRows.push({file:out,start:plan[i].start,duration:plan[i].duration,size:blob.size});
    const link=URL.createObjectURL(blob);clipLinks.push(link);
    const row=document.createElement("div");row.className="out";
    const text=document.createElement("span");text.textContent=out+" · "+(blob.size/1048576).toFixed(1)+" MB";
    const download=document.createElement("a");download.href=link;download.download=out;download.textContent="Download MP4";
    row.append(text,download);el("outputs").append(row);
    await engine.deleteFile(out);
   }
   const report=exportReport({source:file,provenance,mode,clips:outputRows});
   reportLink=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));
   el("report").href=reportLink;el("report").hidden=false;
   say("Export complete. "+plan.length+" MP4 file(s) verified. Download clips and report; nothing was uploaded or published.");
  } finally {
    await engine.deleteFile(input).catch(()=>{});
    if(hookImage)await engine.deleteFile(hookImage).catch(()=>{});
   }
 }catch(error){say("Export failed: "+(error?.message||String(error)));}
 finally{btn.disabled=false;}
});
