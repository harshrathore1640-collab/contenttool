import { test, expect } from "@playwright/test";
import {execFileSync} from "node:child_process";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

test.setTimeout(360000);

test("Both browser video pipelines generate downloadable MP4s", async ({page})=>{
 const home=mkdtempSync(join(tmpdir(),"contenttool-e2e-"));
 try{
  const source=join(home,"sample.mp4");
  execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-y","-f","lavfi","-i",
   "testsrc2=size=160x90:rate=12","-t","7","-c:v","mpeg4",source],{timeout:30000});
  await page.goto("http://127.0.0.1:8799/editor/",{waitUntil:"domcontentloaded"});
  await page.locator("#file").setInputFiles(source);
  await expect(page.locator("#status")).toContainText("Ready for local processing");
  await page.locator("#preview").evaluate(async video=>{
   if(!Number.isFinite(video.duration))await new Promise((resolve,reject)=>{
     video.addEventListener("loadedmetadata",resolve,{once:true});
     video.addEventListener("error",reject,{once:true});
   });
  });
  await page.locator("#seconds").fill("2");
  await page.locator("#hook").fill("");
  await page.locator("#mode").selectOption("short");
  await page.locator("#export").click();
  await expect(page.locator("#status")).toContainText("Export complete.",{timeout:240000});
  await expect(page.locator("#outputs a[download]")).toHaveCount(1);
  const short=await page.locator("#outputs a[download]").first().getAttribute("href");
  const shortData=await page.evaluate(async href=>(await(await fetch(href)).blob()).size,short);
  expect(shortData).toBeGreaterThan(5000);
  await page.locator("#mode").selectOption("long");
  await page.locator("#count").fill("2");
  await page.locator("#export").click();
  await expect(page.locator("#status")).toContainText("Export complete.",{timeout:240000});
  await expect(page.locator("#outputs a[download]")).toHaveCount(2);
  for(const ref of await page.locator("#outputs a[download]").evaluateAll(nodes=>nodes.map(n=>n.href))){
   const size=await page.evaluate(async href=>(await(await fetch(href)).blob()).size,ref);
   expect(size).toBeGreaterThan(5000);
  }
 }finally{rmSync(home,{recursive:true,force:true});}
});
