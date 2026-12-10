import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
/** Read-only Cloudflare preflight; never creates, deploys or changes billing. */
export async function preflight({token,accountId,expectedSubdomain,fetcher=fetch}){
 if(!token||!accountId)throw Error("Cloudflare deployment credentials are missing");
 if(!/^[0-9a-f]{32}$/i.test(accountId))throw Error("Unexpected Cloudflare account identifier");
 const get=async path=>{
  const response=await fetcher("https://api.cloudflare.com/client/v4"+path,{
   headers:{Authorization:"Bearer "+token,Accept:"application/json"},redirect:"error"});
  if(!response.ok)throw Error("Cloudflare read-only preflight HTTP "+response.status+" on "+path.split("/").slice(-2).join("/"));
  const body=await response.json();
  if(body.success!==true)throw Error("Cloudflare read-only preflight refused: "+path);
  return body.result;
 };
 const [settings,subdomain,scripts]=await Promise.all([
  get("/accounts/"+accountId+"/workers/account-settings"),
  get("/accounts/"+accountId+"/workers/subdomain"),
  get("/accounts/"+accountId+"/workers/scripts")
 ]);
 const actual=String(subdomain?.subdomain||"");
 if(actual!==expectedSubdomain)throw Error("Cloudflare workers.dev subdomain does not match target account");
 const exists=Array.isArray(scripts)&&scripts.some(x=>x.id==="gta-contenttool");
 return {ok:true,accountVerified:true,workersDevSubdomain:actual,workerExists:exists,
  usageModel:settings?.default_usage_model||"unknown",
  freeSubscriptionVerified:false,
  note:"Usage model does not establish subscription price. Operator must confirm Workers Free in Cloudflare Dashboard."};
}
if(import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const {CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:accountId}=process.env;
 try{
  const result=await preflight({token,accountId,expectedSubdomain:"harshrathore1640"});
  console.log(JSON.stringify(result,null,2));
 }catch(error){console.error("Cloudflare preflight failed:",error.message);process.exitCode=1;}
}
