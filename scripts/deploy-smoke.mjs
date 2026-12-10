const origin=process.env.CONTENTTOOL_URL;
const token=process.env.ADMIN_TOKEN;
if(!origin?.startsWith("https://")||!token)throw Error("Missing deployment smoke settings");
async function check(path,opts={},status=200){
 const response=await fetch(origin+path,{redirect:"error",signal:AbortSignal.timeout(25000),...opts});
 if(response.status!==status)throw Error(path+": expected "+status+" got "+response.status);
 return response;
}
let healthy=false;
for(let i=0;i<8;i++){
 try{const response=await check("/health");const j=await response.json();
 if(j.ok&&j.service==="gta-contenttool"&&j.publishingEnabled===false&&j.adminConfigured===true&&j.storageConfigured===false){healthy=true;break;}}
 catch(error){if(i===7)throw error;}
 await new Promise(resolve=>setTimeout(resolve,2000));
}
if(!healthy)throw Error("Worker did not become healthy");
await check("/api/dashboard",{},401);
await check("/api/dashboard",{headers:{Authorization:"Bearer invalid-token"}},401);
await check("/api/process/claim",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"},401);
const dashboard=await check("/api/dashboard",{headers:{Authorization:"Bearer "+token}});
const state=await dashboard.json();
if(state.targetPerDay!==10||state.configured?.publisher!==false||state.configured?.storage!==false)throw Error("Dashboard or publishing/storage gate not ready");
await check("/api/publish/create",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({jobId:"",clipIndex:1,caption:"test"})},403);
await check("/media/clips/invalid/01.mp4",{},404);
const editor=await(await check("/editor/")).text();
if(!editor.includes("Two-Pipeline Video Editor"))throw Error("Browser editor missing");
const js=await(await check("/editor/editor.js")).text();
if(js.length<500)throw Error("Browser bundle missing");
console.log("LIVE DEPLOYMENT OK: health, auth, editor assets and disabled publishing.");
