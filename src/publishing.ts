export interface IGEnv {IG_USER_ID?:string;IG_ACCESS_TOKEN?:string;IG_API_VERSION?:string;IG_PUBLISH_ENABLED?:string}
export function igReady(e:IGEnv){return e.IG_PUBLISH_ENABLED==="true"&&!!e.IG_USER_ID&&!!e.IG_ACCESS_TOKEN&&/^v\d+\.\d+$/.test(e.IG_API_VERSION||"")}
export function captionValid(c:string){return c.length<=2200&&!c.includes("\0")}
function endpoint(e:IGEnv){return "https://graph.facebook.com/"+e.IG_API_VERSION}
async function post(e:IGEnv,route:string,fields:Record<string,string>,fetcher:typeof fetch){
 const response=await fetcher(endpoint(e)+route,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({...fields,access_token:e.IG_ACCESS_TOKEN!})});
 const data=await response.json() as {id?:string;error?:{message?:string}};
 if(!response.ok||!data.id)throw Error("Instagram API HTTP "+response.status+": "+(data.error?.message||"Missing id"));
 return data.id;
}
export async function createContainer(e:IGEnv,url:string,caption:string,fetcher:typeof fetch=fetch){
 if(!igReady(e))throw Error("Publishing disabled");
 if(!url.startsWith("https://")||!captionValid(caption))throw Error("Invalid video URL or caption");
 return post(e,"/"+e.IG_USER_ID+"/media",{media_type:"REELS",video_url:url,caption},fetcher);
}
export async function containerStatus(e:IGEnv,id:string,fetcher:typeof fetch=fetch){
 if(!igReady(e)||!/^\d+$/.test(id))throw Error("Publishing disabled or invalid container");
 const url=new URL(endpoint(e)+"/"+id);url.search=new URLSearchParams({fields:"status_code",access_token:e.IG_ACCESS_TOKEN!}).toString();
 const res=await fetcher(url);const data=await res.json() as {status_code?:string};
 if(!res.ok)throw Error("Instagram status check failed HTTP "+res.status);
 return data.status_code||"UNKNOWN";
}
export async function publishContainer(e:IGEnv,id:string,fetcher:typeof fetch=fetch){
 if(!igReady(e)||!/^\d+$/.test(id))throw Error("Publishing disabled or invalid container");
 return post(e,"/"+e.IG_USER_ID+"/media_publish",{creation_id:id},fetcher);
}
