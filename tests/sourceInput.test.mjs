import test from "node:test";import assert from "node:assert/strict";
import {classifyLink,fetchDirectVideo} from "../web/sourceInput.js";
test("direct MP4 and platform pages route to correct mode",()=>{
 assert.equal(classifyLink("https://cdn.example.com/gameplay.mp4?download=1").kind,"direct");
 assert.deepEqual(classifyLink("https://youtu.be/dQw4w9WgXcQ"),{kind:"youtube",url:"https://www.youtube.com/watch?v=dQw4w9WgXcQ"});
 assert.equal(classifyLink("https://instagram.com/reel/ABCdef12345/").kind,"instagram");
});
test("private and invalid video links rejected",()=>{
 for(const s of ["http://example.com/movie.mp4","https://user:pass@foo.com/video.mp4","https://127.0.0.1/video.mp4","https://youtube.com.bad.com/video.mp4","https://example.com/page","javascript:alert(1)"])assert.throws(()=>classifyLink(s));
});
test("fetch direct video refuses HTML and overlimit",async()=>{
 await assert.rejects(fetchDirectVideo("https://cdn.example.com/gameplay.mp4",{fetcher:async()=>({ok:true,headers:new Headers({"content-type":"text/html"}),arrayBuffer:async()=>new ArrayBuffer(12)})}),/video file/);
 await assert.rejects(fetchDirectVideo("https://cdn.example.com/gameplay.mp4",{fetcher:async()=>({ok:true,headers:new Headers({"content-type":"video/mp4","content-length":String(300*1024*1024)})})}),/250 MB/);
});
test("CORS fetch failure explains limitation",async()=>{await assert.rejects(fetchDirectVideo("https://cdn.example.com/video.mp4",{fetcher:async()=>{throw Error("network")}}),/CORS/);});
