import test from "node:test";import assert from "node:assert/strict";
import {normalizeSourceReference,validateUsage,verifyMp4Bytes,exportReport} from "../web/provenance.js";
test("official Youtube shorts and normal videos map to canonical references",()=>{
 const id="dQw4w9WgXcQ";
 assert.equal(normalizeSourceReference("https://youtu.be/"+id+"?t=4","youtube"),"https://www.youtube.com/watch?v="+id);
 assert.equal(normalizeSourceReference("https://youtube.com/shorts/"+id,"youtube"),"https://www.youtube.com/watch?v="+id);
 assert.equal(normalizeSourceReference("https://instagram.com/reel/ABCdef12345/?igsh=foo","instagram"),"https://www.instagram.com/reel/ABCdef12345/");
});
test("spoofed hosts and insecure links rejected",()=>{
 for(const ref of ["https://youtube.com.attacker.example/watch?v=dQw4w9WgXcQ","http://youtu.be/dQw4w9WgXcQ","https://youtube.com/watch?v=bad"]){
  assert.throws(()=>normalizeSourceReference(ref,"youtube"));
 }
 assert.throws(()=>normalizeSourceReference("https://instagram.com.evil.org/reel/ABCdef12345","instagram"));
});
test("operator rights confirmation required before export",()=>{
 assert.throws(()=>validateUsage({origin:"local",usageBasis:"owned",confirmed:false}));
 assert.throws(()=>validateUsage({origin:"youtube",reference:"",usageBasis:"owned",confirmed:true}));
 assert.deepEqual(validateUsage({origin:"local",usageBasis:"owned",confirmed:true}),{origin:"local",sourceUrl:null,usageBasis:"owned",confirmedByOperator:true});
});
test("MP4 output signature validation and genuine export report",()=>{
 const bytes=new Uint8Array(20);bytes.set([102,116,121,112],4);
 assert.equal(verifyMp4Bytes(bytes),true);
 assert.throws(()=>verifyMp4Bytes(new Uint8Array(100)));
 const p=validateUsage({origin:"local",usageBasis:"licensed",confirmed:true});
 const report=exportReport({source:{name:"gameplay.mp4",size:5000,lastModified:100},provenance:p,mode:"long",clips:[{file:"clip_01.mp4",start:8,duration:30,size:4700}],createdAt:"2026-12-10T00:00:00Z"});
 assert.equal(report.published,false);
 assert.equal(report.storage,"browser-local");
 assert.equal(report.clips.length,1);
 assert.equal(report.provenance.usageBasis,"licensed");
});

test("direct HTTPS video URLs retain provenance",()=>{const p=validateUsage({origin:"direct",reference:"https://cdn.example.com/video.mp4",usageBasis:"owned",confirmed:true});assert.equal(p.sourceUrl,"https://cdn.example.com/video.mp4");assert.throws(()=>validateUsage({origin:"direct",reference:"http://cdn.example.com/video.mp4",usageBasis:"owned",confirmed:true}));});
