import test from "node:test";import assert from "node:assert/strict";
import {readinessStages,draftSlotPlan} from "../src/pipeline.ts";
test("readiness exposes missing dependencies without claiming success",()=>{
 const s=readinessStages({youtube:false,runnerConnected:false,storage:false,signing:false,instagram:false,publishingEnabled:false});
 assert.equal(s.length,5);assert(s.every(x=>x.status==="blocked"));
 const ready=readinessStages({youtube:true,runnerConnected:true,storage:true,signing:true,instagram:true,publishingEnabled:false});
 assert.equal(ready.filter(x=>x.status==="ready").length,4);assert.equal(ready.at(-1).status,"blocked");
});
test("10-slot draft never invents finished videos",()=>{
 const now=Date.parse("2027-02-01T00:00:00Z");
 const p=draftSlotPlan("2027-02-05",[],0,now);
 assert(p.ok);assert.equal(p.assigned,0);assert.equal(p.missing,10);
 const full=draftSlotPlan("2027-02-05",[],20,now);
 assert.equal(full.assigned,10);assert.equal(full.missing,0);
});
test("already reserved slots and invalid dates are handled",()=>{
 const now=Date.parse("2027-02-01T00:00:00Z");
 const previous=draftSlotPlan("2027-02-05",[],10,now).slots;
 const result=draftSlotPlan("2027-02-05",[previous[0],previous[1]],4,now);
 assert.equal(result.assigned,4);assert.equal(result.missing,4);
 assert(!result.slots.includes(previous[0]));
 assert.equal(draftSlotPlan("2027-02-30",[],3,now).ok,false);
});
