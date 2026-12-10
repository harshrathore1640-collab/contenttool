import { getAgentByName } from "agents";
import { dashboardHtml } from "./ui";
import { ContentAgent, type Env } from "./agent";
import { indiaDate } from "./planner";
import {mediaKey,signMedia,verifyMedia,MAX_BYTES} from "./media";
import {igReady,captionValid,createContainer,containerStatus,publishContainer} from "./publishing";
export { ContentAgent };
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
function authorized(req:Request,env:Env){
  if(!env.ADMIN_TOKEN)return false;
  const value=req.headers.get("Authorization")||"";
  return value==="Bearer "+env.ADMIN_TOKEN;
}
export default {
  async fetch(request:Request,env:Env){
    const path=new URL(request.url).pathname;
    if(path==="/"&&request.method==="GET")return new Response(dashboardHtml,{headers:{"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' https://i.ytimg.com data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none';","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Cache-Control":"no-store","X-Frame-Options":"DENY"}});
    if(path.startsWith("/media/")&&(request.method==="GET"||request.method==="HEAD")){
      const key=path.slice("/media/".length),params=new URL(request.url).searchParams;
      if(!env.MEDIA_BUCKET||!env.MEDIA_SIGNING_KEY||!await verifyMedia(key,env.MEDIA_SIGNING_KEY,params.get("expires")||"",params.get("sig")||""))
        return new Response("Not found",{status:404});
      const file=await env.MEDIA_BUCKET.head(key);
      if(!file)return new Response("Not found",{status:404});
      const headers=new Headers({"Content-Type":"video/mp4","Accept-Ranges":"bytes","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"});
      const range=request.headers.get("Range");
      if(range){
        const match=range.match(/^bytes=(\d+)-(\d*)$/);
        if(!match)return new Response("Unsupported Range",{status:416});
        const start=Number(match[1]),end=match[2]?Number(match[2]):file.size-1;
        if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||end>=file.size)return new Response("Invalid Range",{status:416});
        headers.set("Content-Range",`bytes ${start}-${end}/${file.size}`);
        headers.set("Content-Length",String(end-start+1));
        if(request.method==="HEAD")return new Response(null,{status:206,headers});
        const object=await env.MEDIA_BUCKET.get(key,{range:{offset:start,length:end-start+1}});
        return object?new Response(object.body,{status:206,headers}):new Response("Not found",{status:404});
      }
      headers.set("Content-Length",String(file.size));
      if(request.method==="HEAD")return new Response(null,{status:200,headers});
      const object=await env.MEDIA_BUCKET.get(key);
      return object?new Response(object.body,{status:200,headers}):new Response("Not found",{status:404});
    }
    if(path==="/health"&&request.method==="GET")return json({ok:true,service:"gta-contenttool",publishingEnabled:igReady(env),storageConfigured:Boolean(env.MEDIA_BUCKET),adminConfigured:Boolean(env.ADMIN_TOKEN)});
    if(!path.startsWith("/api/"))return new Response("Not found",{status:404});
    if(!authorized(request,env))return json({error:"Unauthorized or ADMIN_TOKEN missing"},401);
    try{
      const agent=await getAgentByName(env.ContentAgent,"default");
      if(path==="/api/dashboard"&&request.method==="GET")return json(await agent.dashboard());
      if(path==="/api/discover"&&request.method==="POST")return json(await agent.discover());
      if(path==="/api/batch"&&request.method==="POST"){
        const body=await request.json() as {shorts?:unknown;longs?:unknown;usageBasis?:string};
        const valid=(v:unknown):v is string[]=>Array.isArray(v)&&v.length<=5&&v.every(x=>typeof x==="string"&&x.length<=2048);
        if(!valid(body.shorts)||!valid(body.longs))return json({ok:false,error:"Invalid batch links"},400);
        return json(await agent.submitBatch(body.shorts,body.longs,String(body.usageBasis||"")));
      }
      if(path==="/api/sources"&&request.method==="POST"){
        const body=await request.json() as {url?:string;usageBasis?:string;title?:string};
        return json(await agent.addSource(String(body.url||"").slice(0,2048),String(body.usageBasis||"review-needed"),String(body.title||"").slice(0,240)));
      }
      if(path==="/api/sources/media"&&request.method==="POST"){
        const body=await request.json() as {sourceId?:string;mediaUrl?:string};
        return json(await agent.attachMedia(String(body.sourceId||"").slice(0,128),String(body.mediaUrl||"").slice(0,4096)));
      }
      if(path==="/api/process/create"&&request.method==="POST"){
        const body=await request.json() as {sourceId?:string;mode?:string;clipCount?:number;seconds?:number};
        return json(await agent.createProcessingJob(String(body.sourceId||"").slice(0,128),String(body.mode||""),Number(body.clipCount),Number(body.seconds)));
      }
      if(path==="/api/process/claim"&&request.method==="POST")return json(await agent.claimProcessingJob());
      if(path==="/api/process/finish"&&request.method==="POST"){
        const body=await request.json() as {id?:string;lease?:string;ok?:boolean;detail?:string};
        return json(await agent.finishProcessingJob(String(body.id||"").slice(0,128),String(body.lease||"").slice(0,128),body.ok===true,String(body.detail||"")));
      }
      const upload=path.match(/^\/api\/media\/([0-9a-f-]{36})\/([0-9]{1,2})$/i);
      if(upload&&request.method==="PUT"){
        if(!env.MEDIA_BUCKET)return json({ok:false,error:"Storage not configured (R2 binding missing)"},503);
        const id=upload[1],index=Number(upload[2]),lease=request.headers.get("X-Job-Lease")||"";
        const key=mediaKey(id,index),size=Number(request.headers.get("Content-Length"));
        if(!key||!Number.isSafeInteger(size)||size<1024||size>MAX_BYTES)return json({ok:false,error:"Invalid clip or file size; 60MB maximum"},400);
        if(request.headers.get("Content-Type")!=="video/mp4")return json({ok:false,error:"Expected video/mp4"},415);
        if(!await agent.verifyUploadLease(id,lease))return json({ok:false,error:"Invalid job lease"},403);
        if(!request.body)return json({ok:false,error:"Missing upload body"},400);
        await env.MEDIA_BUCKET.put(key,request.body,{httpMetadata:{contentType:"video/mp4"}});
        return json(await agent.uploadedClip(id,lease,index,key,size));
      }
      const download=path.match(/^\/api\/clips\/([0-9a-f-]{36})\/([0-9]{1,2})\/download$/i);
      if(download&&request.method==="GET"){
        const clip=await agent.clipInfo(download[1],Number(download[2]));
        if(!clip)return json({ok:false,error:"Clip not found"},404);
        if(!env.MEDIA_BUCKET)return json({ok:false,error:"Media storage unavailable"},503);
        const object=await env.MEDIA_BUCKET.get(clip.key);
        if(!object)return json({ok:false,error:"MP4 not found"},404);
        return new Response(object.body,{headers:{"Content-Type":"video/mp4","Content-Disposition":`attachment; filename="gta-${download[1]}-${download[2]}.mp4"`,"Content-Length":String(object.size),"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
      }
      if(path==="/api/publish/prepare"&&request.method==="POST"){
        const body=await request.json() as {jobId?:string;clipIndex?:number;caption?:string};
        const id=String(body.jobId||""),index=Number(body.clipIndex),caption=String(body.caption||"");
        const clip=await agent.clipInfo(id,index);
        if(!clip)return json({ok:false,error:"Uploaded clip not found"},404);
        if(clip.usageBasis==="review-needed")return json({ok:false,error:"Source rights unconfirmed"},403);
        if(!captionValid(caption))return json({ok:false,error:"Invalid caption"},400);
        if(!env.MEDIA_BUCKET||!env.MEDIA_SIGNING_KEY)return json({ok:false,error:"R2 storage or media signing not configured"},503);
        const expires=Math.floor(Date.now()/1000)+48*3600;
        const url=await signMedia(new URL(request.url).origin,clip.key,env.MEDIA_SIGNING_KEY,expires);
        return json({ok:true,clip:{jobId:id,clipIndex:index,size:clip.size,status:clip.status},videoUrl:url,expiresAt:new Date(expires*1000).toISOString(),instagramEnabled:igReady(env),caption,note:"Preview only. No Instagram request was sent."});
      }
      if(path==="/api/publish/create"&&request.method==="POST"){
        if(!igReady(env))return json({ok:false,error:"Publishing is disabled or credentials missing"},403);
        const body=await request.json() as {jobId?:string;clipIndex?:number;caption?:string};
        const id=String(body.jobId||""),index=Number(body.clipIndex),caption=String(body.caption||"");
        const clip=await agent.clipInfo(id,index);
        if(!clip||clip.status!=="stored"||clip.usageBasis==="review-needed"||!captionValid(caption))return json({ok:false,error:"Clip not eligible"},400);
        if(!env.MEDIA_BUCKET||!env.MEDIA_SIGNING_KEY)return json({ok:false,error:"Media storage unavailable"},503);
        const url=await signMedia(new URL(request.url).origin,clip.key,env.MEDIA_SIGNING_KEY,Math.floor(Date.now()/1000)+48*3600);
        const container=await createContainer(env,url,caption);
        return json(await agent.beginPublication(id,index,container,caption));
      }
      if(path==="/api/publish/check"&&request.method==="POST"){
        if(!igReady(env))return json({ok:false,error:"Publishing disabled"},403);
        const body=await request.json() as {jobId?:string;clipIndex?:number};
        const id=String(body.jobId||""),index=Number(body.clipIndex),clip=await agent.clipInfo(id,index);
        if(!clip||!clip.containerId)return json({ok:false,error:"Container not found"},404);
        if(clip.status==="published")return json({ok:true,status:"published",mediaId:clip.igMediaId});
        const status=await containerStatus(env,clip.containerId);
        const next=status==="FINISHED"?"ready":status==="ERROR"||status==="EXPIRED"?"error":"processing";
        return json(await agent.publicationStatus(id,index,next));
      }
      if(path==="/api/publish/confirm"&&request.method==="POST"){
        if(!igReady(env))return json({ok:false,error:"Publishing disabled"},403);
        const body=await request.json() as {jobId?:string;clipIndex?:number};
        const id=String(body.jobId||""),index=Number(body.clipIndex),clip=await agent.clipInfo(id,index);
        if(!clip||clip.status!=="ready"||!clip.containerId)return json({ok:false,error:"Container is not ready"},409);
        const status=await containerStatus(env,clip.containerId);
        if(status!=="FINISHED")return json({ok:false,error:"Instagram container not yet ready"},409);
        if(!await agent.claimPublication(id,index))return json({ok:false,error:"Another publish attempt is in progress"},409);
        try{
          const mediaId=await publishContainer(env,clip.containerId);
          return json(await agent.publicationComplete(id,index,mediaId));
        }catch(error){
          await agent.publicationReview(id,index);
          return json({ok:false,error:"Instagram publish outcome uncertain: check Meta manually before retrying",detail:error instanceof Error?error.message:"Unknown error"},502);
        }
      }
      if(path==="/api/pipeline/report"&&request.method==="GET"){
        const date=new URL(request.url).searchParams.get("date")||"";
        return json(await agent.pipelineReport(date));
      }
      if(path==="/api/pipeline/draft"&&request.method==="POST"){
        const body=await request.json() as {date?:string};
        return json(await agent.draftPipeline(String(body.date||"").slice(0,10)));
      }
      if(path==="/api/ideas"&&request.method==="POST"){
        const body=await request.json() as {researchId?:string};
        return json(await agent.addIdea(String(body.researchId||"").slice(0,128)));
      }
      if(path==="/api/plan"&&request.method==="POST"){
        const body=await request.json() as {id?:string;plannedAt?:string;caption?:string};
        return json(await agent.planIdea(String(body.id||"").slice(0,128),String(body.plannedAt||""),String(body.caption||"")));
      }
      if(path==="/api/plan-day"&&request.method==="POST"){
        const body=await request.json() as {date?:string};
        return json(await agent.planDay(String(body.date||"").slice(0,10)));
      }
      return json({error:"Not found"},404);
    }catch(error){return json({error:error instanceof Error?error.message:"Internal error"},500);}
  },
  async scheduled(_event:ScheduledController,env:Env,ctx:ExecutionContext){
    ctx.waitUntil((async()=>{
      const agent=await getAgentByName(env.ContentAgent,"default");
      if(!igReady(env)||!env.MEDIA_BUCKET||!env.MEDIA_SIGNING_KEY||!env.PUBLIC_ORIGIN)return;
      const now=new Date(_event.scheduledTime||Date.now());
      await agent.draftPipeline(indiaDate(now.getTime()));
      const due=await agent.duePublication(now.toISOString());
      if(!due)return;
      const {jobId:id,clipIndex:index,caption}=due;
      const clip=await agent.clipInfo(id,index);
      if(!clip||clip.usageBasis==="review-needed")return;
      if(clip.status==="stored"){
        const url=await signMedia(env.PUBLIC_ORIGIN,clip.key,env.MEDIA_SIGNING_KEY,Math.floor(Date.now()/1000)+48*3600);
        const container=await createContainer(env,url,caption);
        await agent.beginPublication(id,index,container,caption);
        return;
      }
      if(!clip.containerId)return;
      const status=await containerStatus(env,clip.containerId);
      if(status!=="FINISHED"){
        await agent.publicationStatus(id,index,status==="ERROR"||status==="EXPIRED"?"error":"processing");
        return;
      }
      await agent.publicationStatus(id,index,"ready");
      if(!await agent.claimPublication(id,index))return;
      try{
        const mediaId=await publishContainer(env,clip.containerId);
        await agent.publicationComplete(id,index,mediaId);
        await agent.syncPublishedSchedule(id,index);
      }catch{await agent.publicationReview(id,index);}
    })());
  }
} satisfies ExportedHandler<Env>;
