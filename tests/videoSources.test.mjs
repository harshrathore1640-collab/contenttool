import test from "node:test";
import assert from "node:assert/strict";
import {parseVideoReference,parseDurationSeconds,classifyDuration,normalizeMediaUrl,lookupYouTubeDetails,SEARCH_PROFILES} from "../src/videoSources.ts";

const ID="dQw4w9WgXcQ";
test("YouTube Shorts, watch links and youtu.be resolve to one canonical video",()=>{
  for(const value of ["https://youtu.be/"+ID,"https://www.youtube.com/watch?v="+ID+"&t=3","https://www.youtube.com/shorts/"+ID,"https://m.youtube.com/live/"+ID]){
    assert.deepEqual(parseVideoReference(value),{platform:"youtube",externalId:ID,url:"https://www.youtube.com/watch?v="+ID});
  }
});
test("Instagram reels can be saved as references, without claiming API downloads",()=>{
  assert.deepEqual(parseVideoReference("https://www.instagram.com/reel/ABCdef12345/?igsh=123"),{platform:"instagram",externalId:"reel:ABCdef12345",url:"https://www.instagram.com/reel/ABCdef12345/"});
});
test("fake platforms, insecure links and arbitrary URLs are rejected",()=>{
  for(const input of ["https://youtube.com.attacker.test/watch?v="+ID,"http://youtu.be/"+ID,"https://youtu.be/invalid","https://www.youtube.com/watch?v=../../private","https://instagram.com.evil.tld/reel/ABCdef12345/","file:///private/reel.mp4"])assert.equal(parseVideoReference(input),null);
});
test("durations are classified deterministically",()=>{
  assert.equal(parseDurationSeconds("PT45S"),45);
  assert.equal(parseDurationSeconds("PT1H2M3S"),3723);
  assert.equal(parseDurationSeconds("not-duration"),null);
  assert.equal(classifyDuration(35),"short");
  assert.equal(classifyDuration(3600),"long");
  assert.equal(classifyDuration(null),"unknown");
  assert.equal(SEARCH_PROFILES.length,2);
});
test("media URLs require an exact configured HTTPS host",()=>{
  assert.equal(normalizeMediaUrl("https://media.example.com/clip.mp4","media.example.com"),"https://media.example.com/clip.mp4");
  assert.equal(normalizeMediaUrl("https://media.example.com.evil.org/clip.mp4","media.example.com"),null);
  assert.equal(normalizeMediaUrl("http://media.example.com/clip.mp4","media.example.com"),null);
  assert.equal(normalizeMediaUrl("https://127.0.0.1/foo.mp4","127.0.0.1"),null);
  assert.equal(normalizeMediaUrl("https://media.example.com/clip.mp4",""),null);
});
test("YouTube lookup uses official metadata API and duration without a download",async()=>{
  let observed="";
  const fake=async url=>{observed=String(url);return {ok:true,json:async()=>({items:[{snippet:{title:"GTA VI gameplay",channelTitle:"Gamer",publishedAt:"2026-12-09T10:00:00Z"},contentDetails:{duration:"PT24M10S"},statistics:{viewCount:"5000",likeCount:"100",commentCount:"20"}}]})}};
  const data=await lookupYouTubeDetails(ID,"test-key",fake);
  assert.equal(data.durationSeconds,1450);
  assert.equal(data.views,5000);
  assert.match(observed,/youtube\/v3\/videos/);
  assert.match(observed,/contentDetails/);
});

test("public YouTube oEmbed fallback works without API key and does not invent stats",async()=>{
  const {lookupYouTubeEmbed}=await import("../src/videoSources.ts");
  let observed="";
  const fake=async url=>{observed=String(url);return {ok:true,json:async()=>({title:"A genuine video",author_name:"Creator",thumbnail_url:"https://i.ytimg.com/a.jpg"})}};
  assert.deepEqual(await lookupYouTubeEmbed(ID,fake),{title:"A genuine video",channel:"Creator",thumbnail:"https://i.ytimg.com/a.jpg"});
  assert.match(observed,/youtube.com\/oembed/);
});
