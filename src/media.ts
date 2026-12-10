export interface MediaEnv {MEDIA_BUCKET?:R2Bucket;MEDIA_SIGNING_KEY?:string}
export const MAX_BYTES=60*1024*1024;
export function mediaKey(job:string,index:number){
 if(!/^[a-f0-9-]{36}$/i.test(job)||!Number.isInteger(index)||index<1||index>20)return null;
 return `clips/${job}/${String(index).padStart(2,"0")}.mp4`;
}
async function hmac(secret:string,data:string):Promise<string>{
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(data)))).map(x=>x.toString(16).padStart(2,"0")).join("");
}
export async function signMedia(origin:string,key:string,secret:string,expiry:number){
 if(!secret||!key.startsWith("clips/"))throw Error("Media not configured");
 const sig=await hmac(secret,key+"\n"+expiry);
 return origin+"/media/"+key+"?expires="+expiry+"&sig="+sig;
}
export async function verifyMedia(key:string,secret:string,expiry:string,sig:string,now=Date.now()){
 const n=Number(expiry);
 if(!key.startsWith("clips/")||!secret||!Number.isSafeInteger(n)||n*1000<=now||n*1000>now+72*3600000||!/^[a-f0-9]{64}$/.test(sig))return false;
 const expected=await hmac(secret,key+"\n"+n);let diff=0;
 for(let i=0;i<64;i++)diff|=expected.charCodeAt(i)^sig.charCodeAt(i);
 return diff===0;
}
