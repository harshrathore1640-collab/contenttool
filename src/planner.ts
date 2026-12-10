export const DAILY_TARGET=10;
export const POSTING_TIMES_IST=["08:00","09:30","11:00","12:30","14:00","15:30","17:00","18:30","20:00","22:00"];
const IST_MS=330*60*1000;
export function indiaDate(now=Date.now()):string {
  return new Date(now+IST_MS).toISOString().slice(0,10);
}
export function nextIndiaDate(day:string):string {
  const timestamp=Date.parse(day+"T00:00:00+05:30");
  if(!validDay(day))throw new Error("Invalid India date");
  return indiaDate(timestamp+86400000);
}
export function validDay(day:string):boolean {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
  const ts=Date.parse(day+"T00:00:00+05:30");
  return Number.isFinite(ts)&&indiaDate(ts)===day;
}
export function freePostingSlots(day:string,occupied:string[],now=Date.now()):string[] {
  if(!validDay(day))throw new Error("Date must be a valid YYYY-MM-DD date");
  const blocked=new Set(occupied.map(x=>new Date(x).getTime()));
  return POSTING_TIMES_IST.map(t=>new Date(day+"T"+t+":00+05:30").toISOString())
    .filter(x=>Date.parse(x)>now&&!blocked.has(Date.parse(x)));
}
export function draftCaption(title:string,index:number):string {
  const hooks=["GTA 6 fans: what do you think?","What's your favourite GTA 6 detail?","Let's talk GTA 6 🎮"];
  return hooks[index%hooks.length]+"\n"+title.slice(0,200)+"\n#GTA6 #GTAVI #RockstarGames #Gaming";
}
