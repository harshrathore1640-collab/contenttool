import { Agent } from "agents";
import { calculateScore, TOPICS } from "./score";
import {readinessStages,draftSlotPlan} from "./pipeline";
import {igReady} from "./publishing";
import { DAILY_TARGET, draftCaption, freePostingSlots, validDay } from "./planner";
import { parseVideoReference, normalizeMediaUrl, lookupYouTubeDetails, lookupYouTubeEmbed, SEARCH_PROFILES, classifyDuration, type SourceUsage } from "./videoSources";
export type Env = {ContentAgent:DurableObjectNamespace<ContentAgent>;ADMIN_TOKEN?:string;YOUTUBE_API_KEY?:string;MEDIA_HOSTS?:string;MEDIA_BUCKET?:R2Bucket;MEDIA_SIGNING_KEY?:string;IG_USER_ID?:string;IG_ACCESS_TOKEN?:string;IG_API_VERSION?:string;PUBLIC_ORIGIN?:string;IG_PUBLISH_ENABLED?:string};
export class ContentAgent extends Agent<Env> {
  private init(){
    this.sql`CREATE TABLE IF NOT EXISTS research (id TEXT PRIMARY KEY,title TEXT NOT NULL,channel TEXT NOT NULL,url TEXT NOT NULL,thumbnail TEXT NOT NULL,published_at TEXT NOT NULL,views INTEGER NOT NULL,likes INTEGER NOT NULL,comments INTEGER NOT NULL,score INTEGER NOT NULL,seen_at TEXT NOT NULL)`;
    this.sql`CREATE TABLE IF NOT EXISTS ideas (id TEXT PRIMARY KEY,research_id TEXT,title TEXT NOT NULL,caption TEXT NOT NULL,status TEXT NOT NULL,planned_at TEXT,created_at TEXT NOT NULL)`;
    this.sql`CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY,status TEXT NOT NULL,info TEXT NOT NULL,created_at TEXT NOT NULL)`;
    this.sql`CREATE TABLE IF NOT EXISTS process_jobs (id TEXT PRIMARY KEY,source_id TEXT NOT NULL,mode TEXT NOT NULL,clip_count INTEGER NOT NULL,seconds INTEGER NOT NULL,status TEXT NOT NULL,lease TEXT,lease_until TEXT,detail TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL,updated_at TEXT NOT NULL)`;
    this.sql`CREATE TABLE IF NOT EXISTS pipeline_schedule (id TEXT PRIMARY KEY,job_id TEXT NOT NULL,clip_index INTEGER NOT NULL,scheduled_at TEXT NOT NULL UNIQUE,caption TEXT NOT NULL,status TEXT NOT NULL,created_at TEXT NOT NULL,UNIQUE(job_id,clip_index))`;
    this.sql`CREATE TABLE IF NOT EXISTS media_clips (job_id TEXT NOT NULL,clip_index INTEGER NOT NULL,key TEXT NOT NULL,size INTEGER NOT NULL,uploaded_at TEXT NOT NULL,container_id TEXT,ig_media_id TEXT,publish_status TEXT NOT NULL DEFAULT 'stored',caption TEXT NOT NULL DEFAULT '',PRIMARY KEY(job_id,clip_index))`;
    this.sql`CREATE TABLE IF NOT EXISTS sources (id TEXT PRIMARY KEY,platform TEXT NOT NULL,external_id TEXT NOT NULL,reference_url TEXT NOT NULL,title TEXT NOT NULL,channel TEXT NOT NULL,thumbnail TEXT NOT NULL,kind TEXT NOT NULL,duration_seconds INTEGER,view_count INTEGER NOT NULL DEFAULT 0,usage_basis TEXT NOT NULL,media_url TEXT,media_status TEXT NOT NULL,created_at TEXT NOT NULL,UNIQUE(platform,external_id))`;
  }
  dashboard(){
    this.init();
    return {pipelineQueue:this.sql`SELECT id,job_id AS jobId,clip_index AS clipIndex,scheduled_at AS scheduledAt,status,caption FROM pipeline_schedule ORDER BY scheduled_at DESC LIMIT 50`,mediaClips:this.sql`SELECT job_id AS jobId,clip_index AS clipIndex,size,publish_status AS publishStatus,ig_media_id AS igMediaId,uploaded_at AS uploadedAt FROM media_clips ORDER BY uploaded_at DESC LIMIT 60`,processJobs:this.sql`SELECT id,source_id AS sourceId,mode,clip_count AS clipCount,seconds,status,detail,created_at AS createdAt,updated_at AS updatedAt FROM process_jobs ORDER BY created_at DESC LIMIT 50`,sources:this.sql`SELECT id,platform,reference_url AS referenceUrl,title,channel,thumbnail,kind,duration_seconds AS durationSeconds,view_count AS viewCount,usage_basis AS usageBasis,media_status AS mediaStatus,created_at AS createdAt FROM sources ORDER BY created_at DESC LIMIT 60`,research:this.sql`SELECT id,title,channel,url,thumbnail,published_at AS publishedAt,views,likes,comments,score FROM research ORDER BY score DESC LIMIT 40`,
      ideas:this.sql`SELECT id,research_id AS researchId,title,caption,status,planned_at AS plannedAt,created_at AS createdAt FROM ideas ORDER BY created_at DESC LIMIT 100`,
      runs:this.sql`SELECT status,info,created_at AS createdAt FROM runs ORDER BY created_at DESC LIMIT 8`,
      configured:{youtube:Boolean(this.env.YOUTUBE_API_KEY),instagram:Boolean(this.env.IG_USER_ID),publisher:igReady(this.env),videoEditor:true,storage:Boolean(this.env.MEDIA_BUCKET)},targetPerDay:10};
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
  async submitBatch(shorts:string[],longs:string[],usageBasis:string){
    this.init();
    if(!["owned","licensed","creator-permitted"].includes(usageBasis))return {ok:false,error:"Choose a usage basis for this batch"};
    if(shorts.length!==5||longs.length<1||longs.length>5)return {ok:false,error:"Submit five short links and one to five long links"};
    const entries=[...shorts.map(url=>({url,mode:"short",count:1})),...longs.map((url,i)=>({url,mode:"long",count:Math.floor(5/longs.length)+(i<5%longs.length?1:0)}))];
    const refs=entries.map(e=>parseVideoReference(e.url));
    if(refs.some((r,i)=>!r||(entries[i].mode==="long"&&r.platform!=="youtube")))return {ok:false,error:"Invalid platform link; long videos must be YouTube links"};
    const ids=refs.map(r=>r!.platform+":"+r!.externalId);
    if(new Set(ids).size!==ids.length)return {ok:false,error:"Duplicate links in batch"};
    const results=[];
    for(let i=0;i<entries.length;i++){
      const e=entries[i],id=ids[i],ref=refs[i]!;
      try{
        const existing=this.sql`SELECT id FROM sources WHERE id=${id} LIMIT 1`;
        if(!existing.length){
          const imported=await this.addSource(e.url,usageBasis,ref.platform==="instagram"?"Instagram Reel "+ref.externalId:"");
          if(!imported.ok){results.push({url:e.url,ok:false,error:imported.error});continue;}
        }
        const pending=this.sql`SELECT id FROM process_jobs WHERE source_id=${id} AND mode=${e.mode} AND status IN ('queued','claimed') LIMIT 1` as Array<{id:string}>;
        if(pending.length){results.push({url:e.url,ok:true,id:pending[0].id,reused:true});continue;}
        const job=this.createProcessingJob(id,e.mode,e.count,30);
        results.push({url:e.url,...job});
      }catch{results.push({url:e.url,ok:false,error:"Source or queue request failed"});}
    }
    return {ok:results.every(r=>r.ok),results,target:10,note:"Jobs queued only; rendering and publishing require configured services."};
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

  createProcessingJob(sourceId:string,mode:string,clipCount:number,seconds:number){
    this.init();
    if(!["short","long"].includes(mode))return {ok:false,error:"Select short or long pipeline"};
    if(!Number.isInteger(clipCount)||clipCount<1||clipCount>10)return {ok:false,error:"Clip count must be between 1 and 10"};
    if(mode==="short"&&clipCount!==1)return {ok:false,error:"Shorts pipeline creates exactly one edited reel"};
    if(!Number.isInteger(seconds)||seconds<5||seconds>60)return {ok:false,error:"Clip duration must be 5–60 seconds"};
    const sources=this.sql`SELECT id,usage_basis AS usageBasis,kind FROM sources WHERE id=${sourceId} LIMIT 1` as Array<{id:string;usageBasis:string;kind:string}>;
    const source=sources[0];
    if(!source)return {ok:false,error:"Source not in library"};
    if(source.usageBasis==="review-needed")return {ok:false,error:"Source usage must be confirmed before processing"};
    if(mode==="long"&&source.kind==="short")return {ok:false,error:"Cannot run the long-video pipeline on a short source"};
    if(mode==="short"&&source.kind==="long")return {ok:false,error:"Cannot run the Shorts pipeline on a confirmed long source"};
    const pending=this.sql`SELECT count(*) AS total FROM process_jobs WHERE status IN ('queued','claimed')` as Array<{total:number}>;
    if(pending[0].total>=30)return {ok:false,error:"Maximum 30 pending jobs allowed"};
    const id=crypto.randomUUID(),now=new Date().toISOString();
    this.sql`INSERT INTO process_jobs(id,source_id,mode,clip_count,seconds,status,created_at,updated_at) VALUES(${id},${sourceId},${mode},${clipCount},${seconds},'queued',${now},${now})`;
    return {ok:true,id,status:"queued",note:"Queued for a self-hosted FFmpeg runner; Cloudflare itself will not render video."};
  }
  claimProcessingJob(){
    this.init();
    const now=new Date().toISOString();
    this.sql`UPDATE process_jobs SET status='queued',lease=NULL,lease_until=NULL,detail='Previous lease expired; requeued',updated_at=${now} WHERE status='claimed' AND lease_until<${now}`;
    const rows=this.sql`SELECT j.id,j.source_id AS sourceId,j.mode,j.clip_count AS clipCount,j.seconds,s.reference_url AS referenceUrl,s.usage_basis AS usageBasis FROM process_jobs j JOIN sources s ON s.id=j.source_id WHERE j.status='queued' ORDER BY j.created_at LIMIT 1` as Array<{id:string;sourceId:string;mode:string;clipCount:number;seconds:number;referenceUrl:string;usageBasis:string}>;
    const job=rows[0];if(!job)return {ok:true,job:null};
    if(job.usageBasis==="review-needed")return {ok:false,error:"Job source no longer eligible"};
    const lease=crypto.randomUUID(),until=new Date(Date.now()+30*60*1000).toISOString();
    this.sql`UPDATE process_jobs SET status='claimed',lease=${lease},lease_until=${until},updated_at=${now} WHERE id=${job.id} AND status='queued'`;
    return {ok:true,job:{...job,lease,leaseUntil:until}};
  }
  finishProcessingJob(id:string,lease:string,ok:boolean,detail:string){
    this.init();
    if(!id||!lease||typeof ok!=="boolean")return {ok:false,error:"Missing job id, lease or result"};
    const now=new Date().toISOString(),status=ok?"rendered-local":"failed";
    this.sql`UPDATE process_jobs SET status=${status},lease=NULL,lease_until=NULL,detail=${detail.slice(0,300)},updated_at=${now} WHERE id=${id} AND lease=${lease} AND status='claimed' AND lease_until>=${now}`;
    const rows=this.sql`SELECT id,status FROM process_jobs WHERE id=${id} AND status=${status} AND updated_at=${now} LIMIT 1`;
    return rows.length?{ok:true,status}:{ok:false,error:"Lease invalid, expired, or job already completed"};
  }

  verifyUploadLease(id:string,lease:string){
    this.init();
    const now=new Date().toISOString();
    const rows=this.sql`SELECT id FROM process_jobs WHERE id=${id} AND lease=${lease} AND status='claimed' AND lease_until>=${now} LIMIT 1`;
    return rows.length>0;
  }
  uploadedClip(id:string,lease:string,index:number,key:string,size:number){
    this.init();
    if(!this.verifyUploadLease(id,lease))return {ok:false,error:"Invalid or expired job lease"};
    const now=new Date().toISOString();
    this.sql`INSERT INTO media_clips(job_id,clip_index,key,size,uploaded_at) VALUES(${id},${index},${key},${size},${now}) ON CONFLICT(job_id,clip_index) DO UPDATE SET key=excluded.key,size=excluded.size,uploaded_at=excluded.uploaded_at`;
    return {ok:true,jobId:id,clipIndex:index,status:"stored"};
  }
  clipInfo(id:string,index:number){
    this.init();
    const rows=this.sql`SELECT m.job_id AS jobId,m.clip_index AS clipIndex,m.key,m.size,m.container_id AS containerId,m.ig_media_id AS igMediaId,m.publish_status AS status,m.caption,s.usage_basis AS usageBasis FROM media_clips m JOIN process_jobs j ON j.id=m.job_id JOIN sources s ON s.id=j.source_id WHERE m.job_id=${id} AND m.clip_index=${index} LIMIT 1` as Array<{jobId:string;clipIndex:number;key:string;size:number;containerId:string|null;igMediaId:string|null;status:string;caption:string;usageBasis:string}>;
    return rows[0]||null;
  }
  beginPublication(id:string,index:number,container:string,caption:string){
    this.init();
    const c=this.clipInfo(id,index);
    if(!c||c.status!=="stored")return {ok:false,error:"Clip not ready for publication"};
    const rows=this.sql`UPDATE media_clips SET container_id=${container},publish_status='processing',caption=${caption} WHERE job_id=${id} AND clip_index=${index} AND publish_status='stored'`;
    return {ok:true,status:"processing",containerId:container};
  }
  publicationStatus(id:string,index:number,status:string){
    this.init();this.sql`UPDATE media_clips SET publish_status=${status} WHERE job_id=${id} AND clip_index=${index} AND publish_status IN ('processing','ready','error')`;
    return {ok:true,status};
  }
  claimPublication(id:string,index:number){
    this.init();
    const claimed=this.sql`UPDATE media_clips SET publish_status='publishing' WHERE job_id=${id} AND clip_index=${index} AND publish_status='ready' RETURNING job_id`;
    return claimed.length===1;
  }
  publicationReview(id:string,index:number){
    this.init();
    this.sql`UPDATE media_clips SET publish_status='needs-review' WHERE job_id=${id} AND clip_index=${index} AND publish_status='publishing'`;
    return {ok:false,status:"needs-review",error:"Meta API outcome requires manual reconciliation before retrying"};
  }
  publicationComplete(id:string,index:number,mediaId:string){
    this.init();
    this.sql`UPDATE media_clips SET publish_status='published',ig_media_id=${mediaId} WHERE job_id=${id} AND clip_index=${index} AND publish_status='publishing'`;
    return {ok:true,status:"published",mediaId};
  }

  pipelineReport(day:string){
    this.init();
    if(!validDay(day))return {ok:false,error:"Date must be a valid YYYY-MM-DD date"};
    const start=new Date(day+"T00:00:00+05:30"),end=new Date(start.getTime()+86400000);
    const scheduled=this.sql`SELECT scheduled_at AS at FROM pipeline_schedule WHERE scheduled_at>=${start.toISOString()} AND scheduled_at<${end.toISOString()} AND status IN ('draft','ready','published')` as Array<{at:string}>;
    const ideas=this.sql`SELECT planned_at AS at FROM ideas WHERE status='planned' AND planned_at>=${start.toISOString()} AND planned_at<${end.toISOString()}` as Array<{at:string}>;
    const candidates=this.sql`SELECT m.job_id AS jobId,m.clip_index AS clipIndex,s.title AS title FROM media_clips m JOIN process_jobs j ON j.id=m.job_id JOIN sources s ON s.id=j.source_id WHERE m.publish_status='stored' AND s.usage_basis!='review-needed' AND NOT EXISTS (SELECT 1 FROM pipeline_schedule p WHERE p.job_id=m.job_id AND p.clip_index=m.clip_index) ORDER BY m.uploaded_at LIMIT 20` as Array<{jobId:string;clipIndex:number;title:string}>;
    const runner=this.sql`SELECT count(*) AS count FROM process_jobs WHERE status IN ('claimed','rendered-local','failed')` as Array<{count:number}>;
    const counts=this.sql`SELECT status,count(*) AS count FROM process_jobs GROUP BY status` as Array<{status:string;count:number}>;
    const clips=this.sql`SELECT count(*) AS count FROM media_clips` as Array<{count:number}>;
    const stages=readinessStages({youtube:Boolean(this.env.YOUTUBE_API_KEY),runnerConnected:runner[0].count>0,storage:Boolean(this.env.MEDIA_BUCKET),signing:Boolean(this.env.MEDIA_SIGNING_KEY),instagram:Boolean(this.env.IG_USER_ID&&this.env.IG_ACCESS_TOKEN&&this.env.IG_API_VERSION),publishingEnabled:igReady(this.env)});
    const occupied=[...new Set([...scheduled.map(x=>x.at),...ideas.map(x=>x.at)])];
    const plan=draftSlotPlan(day,occupied,candidates.length);
    return {ok:true,day,stages,plan,candidates,inventory:{storedClips:clips[0].count,eligibleClips:candidates.length,scheduledDrafts:scheduled.length,ideasPlanned:ideas.length,processing:counts}};
  }
  duePublication(now:string){
    this.init();
    const rows=this.sql`SELECT p.job_id AS jobId,p.clip_index AS clipIndex,p.caption FROM pipeline_schedule p JOIN media_clips m ON m.job_id=p.job_id AND m.clip_index=p.clip_index WHERE p.scheduled_at<=${now} AND p.status='draft' AND m.publish_status IN ('stored','processing','ready') ORDER BY p.scheduled_at LIMIT 1` as Array<{jobId:string;clipIndex:number;caption:string}>;
    return rows[0]||null;
  }
  syncPublishedSchedule(id:string,index:number){
    this.init();
    this.sql`UPDATE pipeline_schedule SET status='published' WHERE job_id=${id} AND clip_index=${index} AND EXISTS (SELECT 1 FROM media_clips WHERE job_id=${id} AND clip_index=${index} AND publish_status='published')`;
  }
  draftPipeline(day:string){
    const report=this.pipelineReport(day);
    if(!report.ok||!report.plan?.ok)return {ok:false,error:"Invalid scheduling request"};
    const now=new Date().toISOString();let created=0;
    for(let i=0;i<report.plan.slots.length;i++){
      const clip=report.candidates[i];if(!clip)break;
      const id=crypto.randomUUID(),slot=report.plan.slots[i];
      const caption=("GTA gaming highlight 🎮 "+clip.title+" #GTA6 #Gaming").slice(0,2200);
      this.sql`INSERT INTO pipeline_schedule(id,job_id,clip_index,scheduled_at,caption,status,created_at) VALUES(${id},${clip.jobId},${clip.clipIndex},${slot},${caption},'draft',${now})`;
      created++;
    }
    return {ok:true,created,missing:Math.max(0,report.plan.missing??0),status:"draft-only",note:"No Instagram API or publishing call occurred."};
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
