export type ResearchItem = { id:string; title:string; channel:string; url:string; thumbnail:string; publishedAt:string; views:number; likes:number; comments:number; score:number };
export function calculateScore(views:number,likes:number,comments:number,publishedAt:string):number {
  const hours=Math.max(1,(Date.now()-new Date(publishedAt).getTime())/3600000);
  const velocity=Math.log10(1+Math.max(0,views)/Math.max(1,hours));
  const engagement=Math.min(1,(Math.max(0,likes)+Math.max(0,comments)*2)/Math.max(1,views));
  return Math.max(0,Math.min(100,Math.round(velocity*15+engagement*400)));
}
export const TOPICS=["GTA 6 gameplay","GTA VI trailer details","GTA 6 funny moments"];
