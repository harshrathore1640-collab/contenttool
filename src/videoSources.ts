export type SourcePlatform="youtube"|"instagram";
export type SourceUsage="owned"|"licensed"|"creator-permitted"|"review-needed";
export type MediaKind="short"|"long"|"unknown";
export type VideoReference={platform:SourcePlatform;externalId:string;url:string};

const YOUTUBE_ID=/^[A-Za-z0-9_-]{11}$/;
const INSTA_ID=/^[A-Za-z0-9_-]{5,32}$/;
export function parseVideoReference(value:string):VideoReference|null {
  let url:URL;
  try {url=new URL(value.trim());} catch {return null;}
  if(url.protocol!=="https:"||url.username||url.password||url.port) return null;
  const host=url.hostname.toLowerCase();
  const parts=url.pathname.split("/").filter(Boolean);
  if(["youtube.com","www.youtube.com","m.youtube.com","youtu.be","www.youtu.be"].includes(host)){
    let id="";
    if(host==="youtu.be"||host==="www.youtu.be")id=parts[0]||"";
    else if(parts[0]==="shorts"||parts[0]==="live"||parts[0]==="embed")id=parts[1]||"";
    else if(parts[0]==="watch")id=url.searchParams.get("v")||"";
    if(!YOUTUBE_ID.test(id))return null;
    return {platform:"youtube",externalId:id,url:"https://www.youtube.com/watch?v="+id};
  }
  if(["instagram.com","www.instagram.com"].includes(host)){
    if(!["reel","p","tv"].includes(parts[0]||"")||!INSTA_ID.test(parts[1]||""))return null;
    return {platform:"instagram",externalId:parts[0]+":"+parts[1],url:"https://www.instagram.com/"+parts[0]+"/"+parts[1]+"/"};
  }
  return null;
}
export function parseDurationSeconds(input:string):number|null {
  const match=/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(input);
  if(!match)return null;
  const v=Number(match[1]||0)*86400+Number(match[2]||0)*3600+Number(match[3]||0)*60+Number(match[4]||0);
  return Number.isSafeInteger(v)?v:null;
}
export function classifyDuration(seconds:number|null):MediaKind {
  if(seconds===null||seconds<=0)return "unknown";
  return seconds<=180?"short":"long";
}
export function normalizeMediaUrl(value:string,hosts:string):string|null {
  let url:URL;
  try {url=new URL(value.trim());}catch{return null;}
  if(url.protocol!=="https:"||url.username||url.password||url.port||url.hash)return null;
  if(!/^[a-z0-9.-]+$/i.test(url.hostname))return null;
  const allow=new Set(hosts.toLowerCase().split(",").map(s=>s.trim()).filter(Boolean));
  const host=url.hostname.toLowerCase();
  if(!allow.has(host)||host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||host==="127.0.0.1"||host==="0.0.0.0")return null;
  if(/^\d+\.\d+\.\d+\.\d+$/.test(host))return null;
  return url.toString();
}
export const SEARCH_PROFILES=[
  {query:"GTA 6 gameplay shorts highlights",duration:"short"},
  {query:"GTA VI gameplay walkthrough stream",duration:"long"}
] as const;
export type YouTubeDetails={title:string;channel:string;thumbnail:string;publishedAt:string;durationSeconds:number|null;views:number;likes:number;comments:number};
export async function lookupYouTubeDetails(videoId:string,key:string,fetcher:typeof fetch=fetch):Promise<YouTubeDetails|null>{
  if(!YOUTUBE_ID.test(videoId))throw new Error("Invalid YouTube ID");
  const url=new URL("https://www.googleapis.com/youtube/v3/videos");
  url.search=new URLSearchParams({part:"snippet,contentDetails,statistics",id:videoId,key}).toString();
  const res=await fetcher(url);
  if(!res.ok)throw new Error("YouTube video lookup failed (HTTP "+res.status+")");
  const data=await res.json() as {items?:Array<{snippet?:{title?:string;channelTitle?:string;publishedAt?:string;thumbnails?:{medium?:{url:string}}};contentDetails?:{duration?:string};statistics?:{viewCount?:string;likeCount?:string;commentCount?:string}}>};
  const item=data.items?.[0];
  if(!item?.snippet)return null;
  return {title:item.snippet.title||"Untitled",channel:item.snippet.channelTitle||"Unknown",thumbnail:item.snippet.thumbnails?.medium?.url||"",publishedAt:item.snippet.publishedAt||"",durationSeconds:parseDurationSeconds(item.contentDetails?.duration||""),views:Number(item.statistics?.viewCount||0),likes:Number(item.statistics?.likeCount||0),comments:Number(item.statistics?.commentCount||0)};
}

export async function lookupYouTubeEmbed(videoId:string,fetcher:typeof fetch=fetch):Promise<{title:string;channel:string;thumbnail:string}|null>{
  if(!YOUTUBE_ID.test(videoId))throw new Error("Invalid YouTube ID");
  const url=new URL("https://www.youtube.com/oembed");
  url.search=new URLSearchParams({url:"https://www.youtube.com/watch?v="+videoId,format:"json"}).toString();
  const res=await fetcher(url);
  if(!res.ok)return null;
  const data=await res.json() as {title?:string;author_name?:string;thumbnail_url?:string};
  if(!data.title)return null;
  return {title:data.title,channel:data.author_name||"Unknown",thumbnail:data.thumbnail_url||""};
}
