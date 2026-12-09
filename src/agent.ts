import { Agent } from "agents";
import { calculateScore, TOPICS, type ResearchItem } from "./score";
export type Env = {ContentAgent:DurableObjectNamespace<ContentAgent>;ADMIN_TOKEN?:string;YOUTUBE_API_KEY?:string};
export class ContentAgent extends Agent<Env> {
  private init(){
    this.sql`CREATE TABLE IF NOT EXISTS research (id TEXT PRIMARY KEY,title TEXT NOT NULL,channel TEXT NOT NULL,url TEXT NOT NULL,thumbnail TEXT NOT NULL,published_at TEXT NOT NULL,views INTEGER NOT NULL,likes INTEGER NOT NULL,comments INTEGER NOT NULL,score INTEGER NOT NULL,seen_at TEXT NOT NULL)`;
    this.sql`CREATE TABLE IF NOT EXISTS ideas (id TEXT PRIMARY KEY,research_id TEXT,title TEXT NOT NULL,caption TEXT NOT NULL,status TEXT NOT NULL,planned_at TEXT,created_at TEXT NOT NULL)`;
    this.sql`CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY,status TEXT NOT NULL,info TEXT NOT NULL,created_at TEXT NOT NULL)`;
  }
  dashboard(){
    this.init();
    return {research:this.sql`SELECT id,title,channel,url,thumbnail,published_at AS publishedAt,views,likes,comments,score FROM research ORDER BY score DESC LIMIT 40`,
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
      for(const topic of TOPICS){
        const q=new URL("https://www.googleapis.com/youtube/v3/search");
        q.search=new URLSearchParams({part:"snippet",q:topic,type:"video",order:"date",publishedAfter:new Date(Date.now()-7*86400000).toISOString(),maxResults:"10",key}).toString();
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
    if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(day))return {ok:false,error:"Date must be YYYY-MM-DD"};
    const start=new Date(day+"T00:00:00+05:30");
    if(!Number.isFinite(start.getTime())||start.toISOString().slice(0,10)==="")return {ok:false,error:"Invalid date"};
    if(start.getTime()+86400000<Date.now())return {ok:false,error:"Select today or a future day"};
    const end=new Date(start.getTime()+86400000);
    const occupied=this.sql`SELECT planned_at AS plannedAt FROM ideas WHERE status='planned' AND planned_at>=${start.toISOString()} AND planned_at<${end.toISOString()}` as Array<{plannedAt:string}>;
    const times=["08:00","09:30","11:00","12:30","14:00","15:30","17:00","18:30","20:00","22:00"];
    const blocked=new Set(occupied.map(x=>new Date(x.plannedAt).getTime()));
    const free=times.map(time=>new Date(day+"T"+time+":00+05:30")).filter(x=>x.getTime()>Date.now()&&!blocked.has(x.getTime()));
    const count=Math.min(free.length,Math.max(0,10-occupied.length));
    const videos=this.sql`SELECT id,title FROM research WHERE id NOT IN (SELECT research_id FROM ideas WHERE research_id IS NOT NULL) ORDER BY score DESC LIMIT ${count}` as Array<{id:string;title:string}>;
    const now=new Date().toISOString();let created=0;
    for(let i=0;i<videos.length;i++){
      const video=videos[i],id=crypto.randomUUID();
      const hooks=["This GTA 6 detail deserves another look","What do you think about this GTA 6 moment?","GTA 6 fans are talking about this"];
      const caption=hooks[i%hooks.length]+" 🎮\\n"+video.title+"\\n#GTA6 #GTAVI #RockstarGames #Gaming";
      this.sql`INSERT INTO ideas(id,research_id,title,caption,status,planned_at,created_at) VALUES(${id},${video.id},${video.title},${caption},'planned',${free[i].toISOString()},${now})`;
      created++;
    }
    return {ok:true,created,remaining:10-occupied.length-created,note:"Draft schedules created; publishing and video editing remain disconnected."};
  }

}
