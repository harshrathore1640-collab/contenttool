// Draw original, operator-supplied text in the browser without FFmpeg's unavailable drawtext filter.
export async function renderHookImage(rawText){
 const text=String(rawText||"").trim().slice(0,64);
 if(!text)return null;
 const canvas=document.createElement("canvas");canvas.width=540;canvas.height=960;
 const ctx=canvas.getContext("2d");if(!ctx)throw Error("Text overlay canvas unavailable");
 ctx.font="700 34px system-ui, sans-serif";
 const words=text.split(/\s+/).filter(Boolean),lines=[];let current="";
 for(const word of words){
  const candidate=current?current+" "+word:word;
  if(ctx.measureText(candidate).width>472&&current){lines.push(current);current=word;}
  else current=candidate;
 }
 if(current)lines.push(current);
 if(lines.length>3)throw Error("Opening text is too long to fit on the video");
 const lineHeight=43,boxHeight=lines.length*lineHeight+32;
 ctx.fillStyle="rgba(0,0,0,0.76)";
 ctx.fillRect(20,55,500,boxHeight);
 ctx.fillStyle="#fff";ctx.textAlign="center";ctx.textBaseline="middle";
 for(let i=0;i<lines.length;i++)ctx.fillText(lines[i],270,55+16+(i+0.5)*lineHeight,465);
 const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Opening text PNG failed")),"image/png"));
 return new Uint8Array(await blob.arrayBuffer());
}
