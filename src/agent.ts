import { Agent } from "agents";
import { calculateScore, TOPICS } from "./score";
import { DAILY_TARGET, draftCaption, freePostingSlots, validDay } from "./planner";
import { parseVideoReference, normalizeMediaUrl, lookupYouTubeDetails, lookupYouTubeEmbed, SEARCH_PROFILES, classifyDuration, type SourceUsage } from "./videoSources";
export type Env = {ContentAgent:DurableObjectNamespace<ContentAgent>;ADMIN_TOKEN?:string;YOUTUBE_API_KEY?:string;MEDIA_HOSTS?:string};
export class ContentAgent extends Agent<Env> {
  private init(){
    this.sql`CREATE TABLE IF NOT EXISTS research (id TEXT PRIMARY KEY,title TEXT NOT NULL,channel TEXT NOT NULL,url TEXT NOT NULL,thumbnail TEXT NOT NULL,published_at TEXT NOT NULL,views INTEGER NOT NULL,likes INTEGER NOT NULL,comments INTEGER NOT NULL,score INTEGER NOT NULL,seen_at TEXT NOT NULL)`;
    this.sql`CREATE TABLE IF NOT EXISTS ideas (id TEXT PRIMARY KEY,research_id TEXT,title TEXT NOT NULL,caption TEXT NOT NULL,status TEXT NOT NULL,planned_at TEXT,created_at TEXT NOT NULL)`;
    this.sql`CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY,status TEXT NOT NULL,info TEXT NOT NULL,created_at TEXT NOT NULL)`;
    this.sql`CREATE TABLE IF NOT EXISTS sources (id TEXT PRIMARY KEY,platform TEXT NOT NULL,external_id TEXT NOT NULL,reference_url TEXT NOT NULL,title TEXT NOT NULL,channel TEXT NOT NULL,thumbnail TEXT NOT NULL,kind TEXT NOT NULL,duration_seconds INTEGER,view_count INTEGER NOT NULL DEFAULT 0,usage_basis TEXT NOT NULL,media_url TEXT,media_status TEXT NOT NULL,created_at TEXT NOT NULL,UNIQUE(platform,external_id))`;
  }
  dashboard(){
    this.init();
    return {sources:this.sql`SELECT id,platform,reference_url AS referenceUrl,title,channel,thumbnail,kind,duration_seconds AS durationSeconds,view_count AS viewCount,usage_basis AS usageBasis,media_status AS mediaStatus,created_at AS createdAt FROM sources ORDER BY created_at DESC LIMIT 60`,research:this.sql`SELECT id,title,channel,url,thumbnail,published_at AS publishedAt,views,likes,comments,score FROM research ORDER BY score DESC LIMIT 40`,
      ideas:this.sql`SELECT id,research_id AS researchId,title,caption,status,planned_at AS plannedAt,created_at AS createdAt FROM ideas ORDER BY created_at DESC LIMIT 100`,
      runs:this.sql`SELECT status,info,created_at AS createdAt FROM runs ORDER BY created_at DESC LIMIT 8`,
      configured:{youtube:Boolean(this.env.YOUTUBE_API_KEY),instagram:false,publisher:false,videoEditor:false},targetPerDay:10};
  }
  async discover(){
    this.init();
    if(!this.env.YOUTUBE_API_KEY) return {ok:false,error:"YOUTUBE_API_KEY not configured; no trends invented."};
    const key=this.env.YOUTUBE_API_KEY;
    try {
      const found=new Map<string,{id:string;title:string;channel:string;publishedAt:string;thumbnail:string}>();
      for(const profile of SEARCH_PROFILES){
        const q=new URL("https://www.googleapis.com/youtube/v3/search");
        q.search=new URLSearchParams({part:"snippet",q:profile.query,type:"video",videoDuration:profile.duration,order:"date",publishedAfter:new Date(Date.now()-7*86400000).toISOString(),maxResults:"10",key}).toString();
        const resp=await fetch(q);
        if(!resp.ok) throw new Error("YouTube search error HTTP "+resp.status);
        const json=await resp.json() as {items?:Array<{id?:{videoId?:string};snippet?:{title?:string;channelTitle?:string;publishedAt?:string;thumbnails?:{medium?:{url:string}}}}>};
        for(const item of json.items||[]){
          const id=item.id?.videoId,s=item.snippet;
          if(id&&s?.publishedAt) found.set(id,{id,title:s.title||"Untitled",channel:s.channelTitle||"Unknown",publishedAt:s.publishedAt,thumbnail:s.thumbnails?.medium?.url||""});
        }
      }
      const ids=[...found.keys()];
      if(!ids.length) return {ok:true,found:0};
      const p=new URL("https://www.googleapis.com/youtube/v3/videos");
      p.search=new URLSearchParams({part:"statistics",id:ids.join(","),key}).toString();
      const res=await fetch(p);
      if(!res.ok) throw new Error("YouTube statistics error HTTP "+res.status);
      const detail=await res.json() as {items?:Array<{id:string;statistics?:{viewCount?:string;likeCount?:string;commentCount?:string}}>};
      let count=0;const now=new Date().toISOString();
      for(const v of detail.items||[]){
        const s=found.get(v.id);if(!s)continue;
        const views=Number(v.statistics?.viewCount||0),likes=Number(v.statistics?.likeCount||0),comments=Number(v.statistics?.commentCount||0);
        const score=calculateScore(views,likes,comments,s.publishedAt);
        this.sql`INSERT INTO research (id,title,channel,url,thumbnail,published_at,views,likes,comments,score,seen_at)
          VALUES (${v.id},${s.title},${s.channel},${"https://www.youtube.com/watch?v="+v.id},${s.thumbnail},${s.publishedAt},${views},${likes},${comments},${score},${now})
          ON CONFLICT(id) DO UPDATE SET views=excluded.views,likes=excluded.likes,comments=excluded.comments,score=excluded.score,seen_at=excluded.seen_at`;
        count++;
      }
      const id=crypto.randomUUID();this.sql`INSERT INTO runs(id,status,info,created_at) VALUES (${id},'success',${"Discovered "+count+" reference videos"},${now})`;
      return {ok:true,found:count};
    }catch(error){
      const message=error instanceof Error?error.message:"Unknown discovery error";const id=crypto.randomUUID(),now=new Date().toISOString();
      this.sql`INSERT INTO runs(id,status,info,created_at) VALUES (${id},'error',${message},${now})`;
      return {ok:false,error:message};
    }
  }

  async addSource(referenceUrl:string,usageBasis:string,titleOverride:string){
    this.init();
    const ref=parseVideoReference(referenceUrl);
    if(!ref)return {ok:false,error:"Only supported HTTPS YouTube or Instagram video links are accepted"};
    const accepted=["owned","licensed","creator-permitted","review-needed"] as const;
    if(!accepted.includes(usageBasis as SourceUsage))return {ok:false,error:"Invalid usage basis"};
    const id=ref.platform+":"+ref.externalId,now=new Date().toISOString();
    const exists=this.sql`SELECT id FROM sources WHERE id=${id} LIMIT 1`;
    if(exists.length)return {ok:false,error:"Source already in the library"};
    let title=titleOverride.trim().slice(0,240),channel="",thumbnail="",durationSeconds:number|null=null,views=0;
    if(ref.platform==="youtube"){
      if(this.env.YOUTUBE_API_KEY){
        const details=await lookupYouTubeDetails(ref.externalId,this.env.YOUTUBE_API_KEY);
        if(!details)return {ok:false,error:"Video not found via YouTube API"};
        title=details.title.slice(0,240);channel=details.channel;thumbnail=details.thumbnail;
        durationSeconds=details.durationSeconds;views=details.views;
      }else{
        const preview=await lookupYouTubeEmbed(ref.externalId);
        if(!preview)return {ok:false,error:"Public YouTube preview unavailable. Configure YOUTUBE_API_KEY for the Data API."};
        title=preview.title.slice(0,240);channel=preview.channel;thumbnail=preview.thumbnail;
      }
    }else if(!title)return {ok:false,error:"Provide a title for manually added Instagram references"};
    const kind=classifyDuration(durationSeconds);
    this.sql`INSERT INTO sources(id,platform,external_id,reference_url,title,channel,thumbnail,kind,duration_seconds,view_count,usage_basis,media_url,media_status,created_at)
      VALUES (${id},${ref.platform},${ref.externalId},${ref.url},${title},${channel},${thumbnail},${kind},${durationSeconds},${views},${usageBasis},NULL,'reference-only',${now})`;
    return {ok:true,id,platform:ref.platform,kind,note:"Reference saved. No video has been downloaded."};
  }
  attachMedia(sourceId:string,mediaUrl:string){
    this.init();
    const existing=this.sql`SELECT usage_basis AS usageBasis FROM sources WHERE id=${sourceId} LIMIT 1` as Array<{usageBasis:string}>;
    if(!existing.length)return {ok:false,error:"Source not found"};
    if(existing[0].usageBasis==="review-needed")return {ok:false,error:"Confirm source usage before linking a processing file"};
    const url=normalizeMediaUrl(mediaUrl,this.env.MEDIA_HOSTS||"");
    if(!url)return {ok:false,error:"Media URL must use HTTPS and an exact hostname listed in MEDIA_HOSTS"};
    this.sql`UPDATE sources SET media_url=${url},media_status='linked-unverified' WHERE id=${sourceId}`;
    return {ok:true,note:"File location linked. Media bytes, type, accessibility and rights have NOT been independently verified."};
  }
  addIdea(researchId:string){
    this.init();
    const rows=this.sql`SELECT id,title FROM research WHERE id=${researchId} LIMIT 1` as Array<{id:string;title:string}>;
    const video=rows[0];if(!video) return {ok:false,error:"Research video not found"};
    const exists=this.sql`SELECT id FROM ideas WHERE research_id=${researchId} LIMIT 1`;
    if(exists.length) return {ok:false,error:"Already added to ideas"};
    const id=crypto.randomUUID(),now=new Date().toISOString();
    this.sql`INSERT INTO ideas(id,research_id,title,caption,status,planned_at,created_at)
      VALUES (${id},${researchId},${video.title},'','idea',NULL,${now})`;
    return {ok:true,id};
  }
  planIdea(id:string,plannedAt:string,caption:string){
    this.init();
    const date=new Date(plannedAt);
    if(!Number.isFinite(date.getTime())||date.getTime()<Date.now()) return {ok:false,error:"Choose a future schedule"};
    if(caption.length>2200)return {ok:false,error:"Caption exceeds 2200 characters"};
    const found=this.sql`SELECT id FROM ideas WHERE id=${id} LIMIT 1`;if(!found.length)return {ok:false,error:"Idea not found"};
    this.sql`UPDATE ideas SET status='planned',planned_at=${date.toISOString()},caption=${caption} WHERE id=${id}`;
    return {ok:true,note:"Saved as a plan. Instagram publishing is not connected."};
  }
  planDay(day:string){
    this.init();
    if(!validDay(day))return {ok:false,error:"Date must be a real YYYY-MM-DD date"};
    const dayStart=new Date(day+"T00:00:00+05:30");
    const dayEnd=new Date(dayStart.getTime()+86400000);
    if(dayEnd.getTime()<=Date.now())return {ok:false,error:"Select today or a future day"};
    const occupied=this.sql`SELECT planned_at AS plannedAt FROM ideas WHERE status='planned' AND planned_at>=${dayStart.toISOString()} AND planned_at<${dayEnd.toISOString()}` as Array<{plannedAt:string}>;
    const free=freePostingSlots(day,occupied.map(x=>x.plannedAt)).slice(0,Math.max(0,DAILY_TARGET-occupied.length));
    const now=new Date().toISOString();
    let created=0;
    const existing=this.sql`SELECT id,title,caption FROM ideas WHERE status='idea' ORDER BY created_at ASC LIMIT ${free.length}` as Array<{id:string;title:string;caption:string}>;
    for(const entry of existing){
      const caption=entry.caption||draftCaption(entry.title,created);
      this.sql`UPDATE ideas SET status='planned',planned_at=${free[created]},caption=${caption} WHERE id=${entry.id} AND status='idea'`;
      created++;
    }
    const remaining=Math.max(0,free.length-created);
    const newVideos=this.sql`SELECT id,title FROM research WHERE id NOT IN (SELECT research_id FROM ideas WHERE research_id IS NOT NULL) ORDER BY score DESC LIMIT ${remaining}` as Array<{id:string;title:string}>;
    for(const video of newVideos){
      const id=crypto.randomUUID();
      const caption=draftCaption(video.title,created);
      this.sql`INSERT INTO ideas(id,research_id,title,caption,status,planned_at,created_at) VALUES(${id},${video.id},${video.title},${caption},'planned',${free[created]},${now})`;
      created++;
    }
    return {ok:true,created,plannedTotal:occupied.length+created,remaining:Math.max(0,DAILY_TARGET-occupied.length-created),note:"Draft posting plans only; videos are not edited or published."};
  }

}
