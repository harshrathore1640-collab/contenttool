import { getAgentByName } from "agents";
import { dashboardHtml } from "./ui";
import { ContentAgent, type Env } from "./agent";
import { indiaDate, nextIndiaDate } from "./planner";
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
    if(path==="/"&&request.method==="GET")return new Response(dashboardHtml,{headers:{"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' https://i.ytimg.com data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none';","X-Content-Type-Options":"nosniff"}});
    if(path==="/health")return json({ok:true,service:"gta-contenttool",publishingEnabled:false});
    if(!path.startsWith("/api/"))return new Response("Not found",{status:404});
    if(!authorized(request,env))return json({error:"Unauthorized or ADMIN_TOKEN missing"},401);
    try{
      const agent=await getAgentByName(env.ContentAgent,"default");
      if(path==="/api/dashboard"&&request.method==="GET")return json(await agent.dashboard());
      if(path==="/api/discover"&&request.method==="POST")return json(await agent.discover());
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
    if(!env.YOUTUBE_API_KEY)return;
    ctx.waitUntil((async()=>{
      const agent=await getAgentByName(env.ContentAgent,"default");
      const researched=await agent.discover();
      if(!researched.ok)return;
      const scheduledAt=_event.scheduledTime||Date.now();
      const today=indiaDate(scheduledAt);
      const localHour=new Date(scheduledAt+330*60000).getUTCHours();
      const planDate=localHour>=18?nextIndiaDate(today):today;
      await agent.planDay(planDate);
    })());
  }
} satisfies ExportedHandler<Env>;
