import test from "node:test";import assert from "node:assert/strict";
import {makeClipPlan,ffmpegArgs,validateSource} from "../web/clipPlan.js";
test("short mode trims existing local reels",()=>{const p=makeClipPlan({mode:"short",duration:51,start:10,seconds:30});assert.deepEqual(p,[{start:10,duration:30}]);});
test("long source creates 3 distinct bounded MP4 clip positions",()=>{const p=makeClipPlan({mode:"long",duration:300,start:0,seconds:30,count:3});assert.equal(p.length,3);assert.deepEqual(p.map(x=>x.start),[0,135,270]);});
test("limits reject unsupported formats or oversized jobs",()=>{assert.throws(()=>makeClipPlan({mode:"long",duration:60,start:0,seconds:30,count:10}));assert.throws(()=>makeClipPlan({mode:"short",duration:240,seconds:30}));assert.throws(()=>validateSource({size:251*1024*1024},"short"));});
test("encoded clip uses a fixed FFmpeg command template",()=>{const args=ffmpegArgs({start:15,duration:30},"source.mp4","clip1.mp4","hook.png");assert(args.includes("libx264"));assert(args.join(" ").includes("540:960"));assert(args.join(" ").includes("overlay=0:0"));assert(args.includes("hook.png"));assert(!args.join(" ").includes("drawtext"));});
