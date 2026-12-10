// Media provenance is user-supplied information; it never establishes ownership or permission.
export const MEDIA_ORIGINS = Object.freeze(["local","direct","youtube","instagram"]);
export const USAGE_BASIS = Object.freeze(["owned","licensed","creator-permitted"]);
export function normalizeSourceReference(value,origin){
 const raw=String(value||"").trim();
 if(origin==="local")return null;
 if(origin==="direct"){
  let u;try{u=new URL(raw)}catch{throw Error("Enter a valid direct HTTPS video file link.");}
  if(u.protocol!=="https:"||u.username||u.password||u.port||u.hash||![".mp4",".m4v",".mov"].some(ext=>u.pathname.toLowerCase().endsWith(ext)))throw Error("Invalid direct video file link.");
  return u.href;
 }
 if(!["youtube","instagram"].includes(origin))throw Error("Unknown media origin.");
 let u;try{u=new URL(raw)}catch{throw Error("Enter a valid HTTPS source video link.");}
 if(u.protocol!=="https:"||u.username||u.password||u.port)throw Error("Only standard HTTPS video URLs are accepted.");
 const host=u.hostname.toLowerCase();
 if(origin==="youtube"){
  if(!["youtube.com","www.youtube.com","m.youtube.com","youtu.be","www.youtu.be"].includes(host))throw Error("Expected an official YouTube link.");
  const parts=u.pathname.split("/").filter(Boolean);
  const id=host.endsWith("youtu.be")?parts[0]:parts[0]==="watch"?u.searchParams.get("v"):["shorts","live"].includes(parts[0])?parts[1]:null;
  if(!/^[A-Za-z0-9_-]{11}$/.test(id||""))throw Error("Invalid YouTube video identifier.");
  return "https://www.youtube.com/watch?v="+id;
 }
 if(!["instagram.com","www.instagram.com"].includes(host))throw Error("Expected an official Instagram link.");
 const parts=u.pathname.split("/").filter(Boolean);
 if(!["reel","p","tv"].includes(parts[0])||!/^[A-Za-z0-9_-]{5,32}$/.test(parts[1]||""))throw Error("Invalid Instagram Reel reference.");
 return "https://www.instagram.com/"+parts[0]+"/"+parts[1]+"/";
}
export function validateUsage({origin,reference,usageBasis,confirmed}){
 if(!MEDIA_ORIGINS.includes(origin))throw Error("Choose video origin.");
 if(!USAGE_BASIS.includes(usageBasis))throw Error("Choose an accepted usage basis.");
 if(confirmed!==true)throw Error("Confirm that you have permission to use this video.");
 const originalUrl=normalizeSourceReference(reference,origin);
 return {origin,sourceUrl:originalUrl,usageBasis,confirmedByOperator:true};
}
export function verifyMp4Bytes(bytes){
 const data=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 if(data.byteLength<16)throw Error("MP4 export too small.");
 // MP4 normally has an ISO Base Media 'ftyp' box near the beginning.
 const matches=String.fromCharCode(...data.subarray(4,8))==="ftyp";
 if(!matches)throw Error("Export is not a recognized MP4 file.");
 return true;
}
export function exportReport({source,provenance,mode,clips,createdAt=new Date().toISOString()}){
 if(!source||!Array.isArray(clips)||clips.length===0)throw Error("No completed clips to report.");
 if(!provenance?.confirmedByOperator)throw Error("Media usage confirmation required.");
 const file={name:String(source.name).slice(0,180),sizeBytes:Number(source.size),lastModified:Number(source.lastModified||0)};
 if(!Number.isSafeInteger(file.sizeBytes)||file.sizeBytes<=0)throw Error("Invalid source file.");
 return {schema:"contenttool-media-export-v1",createdAt,mode,source:file,
  provenance:{origin:provenance.origin,sourceUrl:provenance.sourceUrl,usageBasis:provenance.usageBasis,confirmedByOperator:true},
  storage:"browser-local",published:false,
  clips:clips.map(c=>({file:String(c.file),startSeconds:Number(c.start),durationSeconds:Number(c.duration),sizeBytes:Number(c.size)}))};
}
