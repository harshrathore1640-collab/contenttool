import test from "node:test";import assert from "node:assert/strict";
import {mediaKey,signMedia,verifyMedia} from "../src/media.ts";
import {igReady,createContainer,containerStatus,publishContainer} from "../src/publishing.ts";
const id="c23d83c5-98ea-4df8-a8a0-97288ff1bdea";
test("signed media URLs cannot be altered or reused past expiration",async()=>{
 const k=mediaKey(id,2),now=Date.now(),expires=Math.floor(now/1000)+1200;
 assert.equal(mediaKey("../unsafe",1),null);
 const u=new URL(await signMedia("https://worker.example",k,"test-secret-123",expires));
 assert(await verifyMedia(k,"test-secret-123",u.searchParams.get("expires"),u.searchParams.get("sig"),now));
 assert(!await verifyMedia(mediaKey(id,3),"test-secret-123",u.searchParams.get("expires"),u.searchParams.get("sig"),now));
 assert(!await verifyMedia(k,"test-secret-123",u.searchParams.get("expires"),u.searchParams.get("sig"),now+1300000));
});
test("Instagram is disabled until explicit opt in",async()=>{
 const e={IG_USER_ID:"123",IG_ACCESS_TOKEN:"test",IG_API_VERSION:"v25.0"};
 assert.equal(igReady(e),false);await assert.rejects(()=>createContainer(e,"https://example.org/a.mp4","caption"));
});
test("Instagram create, check and publish use separate API phases",async()=>{
 const e={IG_USER_ID:"123",IG_ACCESS_TOKEN:"test",IG_API_VERSION:"v25.0",IG_PUBLISH_ENABLED:"true"};
 const calls=[];const mock=async(u,options)=>{calls.push({url:String(u),body:String(options?.body||"")});return {ok:true,status:200,json:async()=>({id:calls.length===1?"987":"456",status_code:"FINISHED"})}};
 const id=await createContainer(e,"https://example.org/a.mp4","GTA clip",mock);
 assert.equal(id,"987");assert(calls[0].body.includes("media_type=REELS"));
 assert.equal(await containerStatus(e,id,mock),"FINISHED");
 assert.equal(await publishContainer(e,id,mock),"456");
 assert(calls[2].body.includes("creation_id=987"));
});
