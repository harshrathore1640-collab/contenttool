import {DAILY_TARGET,freePostingSlots,validDay} from "./planner.ts";
export type State="ready"|"blocked"|"optional";
export type Stage={key:string;label:string;status:State;reason:string};
export type Setup={youtube:boolean;storage:boolean;signing:boolean;instagram:boolean;publishingEnabled:boolean;runnerConnected:boolean};
export function readinessStages(s:Setup):Stage[]{
 return [
  {key:"research",label:"YouTube discovery",status:s.youtube?"ready":"blocked",reason:s.youtube?"API key configured":"YOUTUBE_API_KEY missing; manual source import still available"},
  {key:"runner",label:"Video processing runner",status:s.runnerConnected?"ready":"blocked",reason:s.runnerConnected?"A runner claimed a job":"No runner has claimed a job yet"},
  {key:"storage",label:"Finished MP4 storage",status:s.storage&&s.signing?"ready":"blocked",reason:s.storage&&s.signing?"Optional R2 and media signing configured":"R2 binding or MEDIA_SIGNING_KEY missing"},
  {key:"instagram",label:"Instagram API account",status:s.instagram?"ready":"blocked",reason:s.instagram?"User/token/version configured":"Meta account credentials are not fully configured"},
  {key:"posting",label:"Public posting",status:s.publishingEnabled?"ready":"blocked",reason:s.publishingEnabled?"Explicit opt-in enabled":"IG_PUBLISH_ENABLED is off (safe default)"}
 ];
}
export function draftSlotPlan(day:string,occupied:string[],available:number,now=Date.now()){
 if(!validDay(day))return {ok:false,error:"Date must be a real YYYY-MM-DD day",slots:[] as string[]};
 if(!Number.isSafeInteger(available)||available<0)return {ok:false,error:"Invalid available clip count",slots:[] as string[]};
 const slots=freePostingSlots(day,occupied,now).slice(0,Math.min(available,Math.max(0,DAILY_TARGET-occupied.length)));
 return {ok:true,date:day,slots,assigned:slots.length,missing:Math.max(0,DAILY_TARGET-occupied.length-slots.length),note:"Draft queue only; no Instagram request or video rendering."};
}
