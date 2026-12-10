import test from "node:test";import assert from "node:assert/strict";
import {preflight} from "../scripts/cloudflare-preflight.mjs";
const base={token:"test-token",accountId:"95f6c026d8ce3c03f9044ad45ba4a4c9",expectedSubdomain:"harshrathore1640"};
function fake(overrides={}){
 const seen=[];
 const fetcher=async (url,opts)=>{
  seen.push({url,opts});
  const path=new URL(url).pathname;
  const value=path.endsWith("/account-settings")?{default_usage_model:"standard"}:path.endsWith("/subdomain")?{subdomain:overrides.domain||"harshrathore1640"}:path.endsWith("/scripts")?overrides.scripts||[]:[];
  return {ok:!overrides.denied,status:overrides.denied?403:200,json:async()=>({success:true,result:value})};
 };
 return {seen,fetcher};
}
test("read-only probe does not claim standard usage means Workers Free",async()=>{
 const f=fake();const result=await preflight({...base,fetcher:f.fetcher});
 assert.equal(result.ok,true);assert.equal(result.usageModel,"standard");
 assert.equal(result.freeSubscriptionVerified,false);assert.equal(result.workerExists,false);
 assert.equal(f.seen.length,3);
 assert(f.seen.every(x=>x.opts.redirect==="error"&&x.opts.headers.Authorization==="Bearer test-token"));
 assert(f.seen.every(x=>!x.opts.method||x.opts.method==="GET"));
});
test("wrong subdomain fails closed",async()=>{
 await assert.rejects(preflight({...base,fetcher:fake({domain:"wrong"}).fetcher}),/subdomain/);
});
test("read permissions are required; no billing writes attempted",async()=>{
 await assert.rejects(preflight({...base,fetcher:fake({denied:true}).fetcher}),/403/);
});
test("existing Worker is reported, not overwritten",async()=>{
 const r=await preflight({...base,fetcher:fake({scripts:[{id:"gta-contenttool"}]}).fetcher});
 assert.equal(r.workerExists,true);
});
