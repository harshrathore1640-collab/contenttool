import {MAX_FILE_BYTES} from "./clipPlan.js";
import {normalizeSourceReference} from "./provenance.js";
export function classifyLink(raw){
 let url;try{url=new URL(String(raw||"").trim());}catch{throw Error("Enter a valid HTTPS video link.");}
 if(url.protocol!=="https:"||url.username||url.password||url.port||url.hash)throw Error("Only standard HTTPS links without embedded credentials are accepted.");
 const host=url.hostname.toLowerCase();
 if(["youtube.com","www.youtube.com","m.youtube.com","youtu.be","www.youtu.be"].includes(host))
  return {kind:"youtube",url:normalizeSourceReference(url.href,"youtube")};
 if(["instagram.com","www.instagram.com"].includes(host))
  return {kind:"instagram",url:normalizeSourceReference(url.href,"instagram")};
 if(host.includes("youtube.com")||host.includes("instagram.com")||host.includes("youtu.be"))throw Error("Deceptive platform hostname is not accepted.");
 if(host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host)||host.includes(":")||!host.includes("."))throw Error("Use a public HTTPS video file URL.");
 if(!/\.(?:mp4|m4v|mov)(?:$)/i.test(url.pathname))throw Error("Use an HTTPS direct MP4/MOV file link or an official YouTube/Instagram video page.");
 return {kind:"direct",url:url.href};
}
export async function fetchDirectVideo(url,{fetcher=fetch,onStatus=()=>{}}={}){
 const link=classifyLink(url);
 if(link.kind!=="direct")throw Error("This platform link requires the processing runner.");
 onStatus("Fetching directly accessible video file...");
 let response;
 try{response=await fetcher(link.url,{mode:"cors",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(90000)});}
 catch{throw Error("Could not fetch the video. The file host must allow browser access (CORS) and return the video directly.");}
 if(!response.ok)throw Error("Video download failed HTTP "+response.status);
 const contentLength=Number(response.headers.get("content-length")||0);
 if(contentLength>MAX_FILE_BYTES)throw Error("Remote video exceeds 250 MB browser limit.");
 const type=response.headers.get("content-type")||"";
 if(type&&!/video\/(?:mp4|quicktime|x-m4v)|application\/octet-stream/i.test(type))throw Error("The link did not return a video file.");
 const bytes=await response.arrayBuffer();
 if(!bytes.byteLength||bytes.byteLength>MAX_FILE_BYTES)throw Error("Video file is empty or exceeds the 250 MB limit.");
 const filename=(new URL(link.url).pathname.split("/").pop()||"video.mp4").slice(0,120);
 return new File([bytes],filename,{type:type.startsWith("video/")?type:"video/mp4"});
}
