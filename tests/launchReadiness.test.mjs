import test from "node:test";
import assert from "node:assert/strict";
import {checkLaunchReadiness,formatLaunchSummary} from "../scripts/launch-readiness.mjs";

const accountId="95f6c026d8ce3c03f9044ad45ba4a4c9";
const args={accountId,cloudflareToken:"a-token",adminToken:"a".repeat(40),freePlanConfirmed:"YES"};
const mock=async()=>({ok:true,accountVerified:true,workerExists:false});

test("no secrets and no verified free tier fail closed without cloud writes",async()=>{
 let called=false;
 const result=await checkLaunchReadiness({
  cloudflareToken:"",adminToken:"",freePlanConfirmed:"NO",accountId,
  checkCloudflare:async()=>{called=true;throw Error("must not call")}
 });
 assert.equal(result.status,"BLOCKED");
 assert.equal(called,false);
 assert.equal(result.checks.length,4);
 assert.equal(result.workerDeployed,null);
});

test("valid user confirmation and token metadata permit manual deployment only",async()=>{
 const result=await checkLaunchReadiness({...args,checkCloudflare:mock});
 assert.equal(result.status,"READY_FOR_MANUAL_DEPLOY");
 assert.equal(result.workerDeployed,false);
 assert.match(formatLaunchSummary(result),/does not start deployment/i);
});

test("short admin token and wrong plan confirmation fail even with Cloudflare access",async()=>{
 const result=await checkLaunchReadiness({...args,adminToken:"short",freePlanConfirmed:"NO",checkCloudflare:mock});
 assert.equal(result.status,"BLOCKED");
 assert.deepEqual(result.checks.map(x=>x.ready),[true,false,false,true]);
});

test("read permission errors remain blockers without revealing token values",async()=>{
 const result=await checkLaunchReadiness({...args,checkCloudflare:async()=>{throw Error("private-token-should-never-leak")}});
 assert.equal(result.status,"BLOCKED");
 assert(!JSON.stringify(result).includes("private-token-should-never-leak"));
});
