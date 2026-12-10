import { test, expect } from "@playwright/test";
import {execFileSync} from "node:child_process";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {readFileSync} from "node:fs";

test.setTimeout(220000);

test("Both browser video pipelines generate downloadable MP4s", async ({page})=>{
 const home=mkdtempSync(join(tmpdir(),"contenttool-e2e-"));
 try{
  const source=join(home,"sample.mp4");
  execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-y","-f","lavfi","-i",
   "testsrc2=size=160x90:rate=12","-t","7","-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart",source],{timeout:30000});
  page.on("pageerror",error=>console.log("BROWSER ERROR:",error.message));
 page.on("console",msg=>{if(msg.type()==="error")console.log("BROWSER CONSOLE:",msg.text());});
 await page.goto("http://127.0.0.1:8799/editor/",{waitUntil:"domcontentloaded"});
  await expect(page.locator("#uploadTab")).toBeVisible();
  await page.locator("#linkTab").click();
  await expect(page.locator("#videoLink")).toBeVisible();
  await page.route("https://cdn.example.com/gta-test.mp4",route=>route.fulfill({status:200,headers:{"content-type":"video/mp4","access-control-allow-origin":"*"},body:readFileSync(source)}));
  await page.locator("#videoLink").fill("https://cdn.example.com/gta-test.mp4");
  await page.locator("#loadLink").click();
  await expect(page.locator("#status")).toContainText("Ready for browser editing");
  await expect.poll(()=>page.locator("#preview").evaluate(v=>v.duration),{timeout:15000}).toBeGreaterThan(0);
  await expect(page.locator("#origin")).toHaveValue("direct");
  await expect(page.locator("#sourceUrl")).toHaveValue("https://cdn.example.com/gta-test.mp4");
  await page.locator("#uploadTab").click();
  await page.locator("#file").setInputFiles(source);
  await expect(page.locator("#status")).toContainText("Ready for browser editing");
  await expect.poll(()=>page.locator("#preview").evaluate(video=>video.readyState>=1 && Number.isFinite(video.duration)?video.duration:0),{timeout:15000}).toBeGreaterThan(0);
  await page.locator("#rightsConfirm").check();
  await page.locator("#seconds").fill("2");
  await page.locator("#hook").fill("GTA moment");
  await page.locator("#mode").selectOption("short");
  await page.locator("#export").click();
  await expect(page.locator("#status")).toContainText(/Export complete\.|Export failed:/,{timeout:120000});
  expect(await page.locator("#status").textContent()).toContain("Export complete.");
  await expect(page.locator("#outputs a[download]")).toHaveCount(1);
  await expect(page.locator("#report")).toBeVisible();
  const short=await page.locator("#outputs a[download]").first().getAttribute("href");
  const shortData=await page.evaluate(async href=>(await(await fetch(href)).blob()).size,short);
  expect(shortData).toBeGreaterThan(5000);
  await page.locator("#mode").selectOption("long");
  await page.locator("#count").fill("2");
  await page.locator("#export").click();
  await expect(page.locator("#status")).toContainText(/Export complete\.|Export failed:/,{timeout:120000});
  expect(await page.locator("#status").textContent()).toContain("Export complete.");
  await expect(page.locator("#outputs a[download]")).toHaveCount(2);
  const jsonHref=await page.locator("#report").getAttribute("href");
  const manifest=await page.evaluate(async url=>(await(await fetch(url)).json()),jsonHref);
  expect(manifest.schema).toBe("contenttool-media-export-v1");
  expect(manifest.mode).toBe("long");
  expect(manifest.clips).toHaveLength(2);
  expect(manifest.published).toBe(false);
  for(const ref of await page.locator("#outputs a[download]").evaluateAll(nodes=>nodes.map(n=>n.href))){
   const size=await page.evaluate(async href=>(await(await fetch(href)).blob()).size,ref);
   expect(size).toBeGreaterThan(5000);
  }
 }finally{rmSync(home,{recursive:true,force:true});}
});
