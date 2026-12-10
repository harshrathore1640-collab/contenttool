import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { appendFile } from "node:fs/promises";
import { preflight } from "./cloudflare-preflight.mjs";

export async function checkLaunchReadiness({cloudflareToken,adminToken,freePlanConfirmed,accountId,checkCloudflare=preflight}){
 const checks=[];
 const add=(name,ready,detail)=>checks.push({name,ready,detail});
 add("Cloudflare restricted API token",Boolean(cloudflareToken),"GitHub secret CLOUDFLARE_API_TOKEN");
 add("Admin API token",typeof adminToken==="string"&&adminToken.length>=32,"GitHub secret CONTENTTOOL_ADMIN_TOKEN (32+ characters)");
 add("Workers Free subscription verified",freePlanConfirmed==="YES","Confirm the actual subscription in Cloudflare Dashboard; standard usage model is not proof");
 let cloudflare=null;
 if(cloudflareToken){
  try{
   cloudflare=await checkCloudflare({token:cloudflareToken,accountId,expectedSubdomain:"harshrathore1640"});
   add("Cloudflare account, scope and workers.dev subdomain",cloudflare.ok===true&&cloudflare.accountVerified===true,"Read-only Cloudflare API verification");
  }catch{
   add("Cloudflare account, scope and workers.dev subdomain",false,"Read-only check unavailable. Verify restricted token scopes and target account.");
  }
 }else add("Cloudflare account, scope and workers.dev subdomain",false,"Provide the API token to enable read-only account verification");
 return {status:checks.every(x=>x.ready)?"READY_FOR_MANUAL_DEPLOY":"BLOCKED",
  checks,workerDeployed:cloudflare?.workerExists??null,
  note:"Audit only: does not deploy, create storage, alter billing or publish Instagram."};
}
export function formatLaunchSummary(result){
 const lines=["## ContentTool — Launch readiness", "",
  "| Check | Result | Requirement |","|---|---|---|",
  ...result.checks.map(c=>`| ${c.name} | ${c.ready?"Ready":"Blocked"} | ${c.detail} |`),
  "",`**Status:** ${result.status}`,
  `**ContentTool deployed:** ${result.workerDeployed===null?"Not checked":result.workerDeployed?"Yes":"No"}`,
  "",result.note,
  "","The audit does not start deployment. To deploy, run the separate *Deploy ContentTool to Cloudflare* workflow after confirming Free plan and required secrets."];
 return lines.join("\n")+"\n";
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const result=await checkLaunchReadiness({
  cloudflareToken:process.env.CLOUDFLARE_API_TOKEN,
  adminToken:process.env.ADMIN_TOKEN,
  freePlanConfirmed:process.env.FREE_PLAN_CONFIRMED,
  accountId:process.env.CLOUDFLARE_ACCOUNT_ID
 });
 const report=formatLaunchSummary(result);
 if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,report);
 console.log(report);
}
