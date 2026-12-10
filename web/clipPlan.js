export const MAX_FILE_BYTES=250*1024*1024;
export function validateSource(file, mode){
  if(!file || !Number.isFinite(file.size) || file.size<=0 || file.size>MAX_FILE_BYTES)
    throw Error("Choose a local video file below 250 MB.");
  if(mode!=="short" && mode!=="long")throw Error("Choose a processing pipeline.");
  return true;
}
export function makeClipPlan({mode,duration,start=0,seconds=30,count=3}){
  const n=Number(duration),s=Number(start),len=Number(seconds),total=Number(count);
  if(!["short","long"].includes(mode)||!Number.isFinite(n)||n<2)throw Error("Invalid video or mode.");
  if(!Number.isFinite(s)||s<0||s>=n)throw Error("Start time must be inside the video.");
  if(!Number.isFinite(len)||len<2||len>60)throw Error("Clip duration must be between 2 and 60 seconds.");
  if(mode==="short"){
    if(n>180)throw Error("Shorts/Reels mode accepts videos up to 180 seconds. Use long-video mode.");
    return [{start:s,duration:Math.min(len,n-s)}];
  }
  if(!Number.isInteger(total)||total<1||total>3)throw Error("Browser mode supports 1–3 clips per session.");
  if(n-s<len)throw Error("Source is too short for the selected clip duration.");
  const end=n-len;
  return Array.from({length:total},(_,i)=>({
    start:Math.round((s+(total===1?0:(end-s)*i/(total-1)))*100)/100,duration:len
  }));
}
export function ffmpegArgs({start,duration},filename,output,hook=""){
  const safeText=String(hook).trim().slice(0,64).replace(/[\\:'%,[\];]/g," ").replace(/[\r\n]/g," ");
  const filters=["scale=540:960:force_original_aspect_ratio=increase","crop=540:960","fps=24","format=yuv420p"];
  // Plain text only, never inserted as an arbitrary command or FFmpeg filter.
  if(safeText)filters.push("drawtext=text='"+safeText+"':fontsize=31:fontcolor=white:box=1:boxcolor=black@0.65:boxborderw=10:x=(w-text_w)/2:y=55");
  return ["-ss",String(start),"-i",filename,"-t",String(duration),"-vf",filters.join(","),
    "-c:v","libx264","-preset","ultrafast","-crf","28","-pix_fmt","yuv420p",
    "-c:a","aac","-b:a","96k","-movflags","+faststart",output];
}
