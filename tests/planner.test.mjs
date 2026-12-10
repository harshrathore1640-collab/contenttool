import test from "node:test";
import assert from "node:assert/strict";
import {DAILY_TARGET,POSTING_TIMES_IST,indiaDate,nextIndiaDate,validDay,freePostingSlots,draftCaption} from "../src/planner.ts";

test("ten distinct IST posting slots are generated",()=>{
  const list=freePostingSlots("2027-01-12",[],Date.parse("2027-01-11T00:00:00Z"));
  assert.equal(list.length,DAILY_TARGET);
  assert.equal(new Set(list).size,DAILY_TARGET);
  assert.equal(POSTING_TIMES_IST.length,DAILY_TARGET);
  assert.equal(list[0],"2027-01-12T02:30:00.000Z");
});
test("existing and past slots are never reused",()=>{
  const now=Date.parse("2027-01-12T04:00:00.000Z");
  const list=freePostingSlots("2027-01-12",["2027-01-12T05:30:00.000Z"],now);
  assert(!list.some(x=>Date.parse(x)<=now));
  assert(!list.includes("2027-01-12T05:30:00.000Z"));
});
test("invalid dates reject nonexistent days and unsafe formats",()=>{
  assert.equal(validDay("2027-02-30"),false);
  assert.equal(validDay("2027-01-12"),true);
  assert.equal(validDay("2027/01/12"),false);
  assert.throws(()=>freePostingSlots("2027-02-30",[],0));
});
test("India date stays correct across UTC midnight and year boundary",()=>{
  assert.equal(indiaDate(Date.parse("2026-12-31T20:00:00Z")),"2027-01-01");
  assert.equal(nextIndiaDate("2026-12-31"),"2027-01-01");
});
test("captions are clearly draft text and stay bounded",()=>{
  const text=draftCaption("GTA VI gameplay",0);
  assert(text.includes("GTA VI gameplay"));
  assert(text.includes("#GTA6"));
  assert(draftCaption("a".repeat(300),2).length<300);
});
