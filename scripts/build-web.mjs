import {mkdir} from "node:fs/promises";
import {build} from "esbuild";
const root="public/editor";
await mkdir(root,{recursive:true});
await build({entryPoints:["node_modules/@ffmpeg/ffmpeg/dist/esm/worker.js"],bundle:true,format:"iife",platform:"browser",target:"es2022",outfile:root+"/ffmpeg-worker.js"});
await build({entryPoints:["web/editor.js"],bundle:true,format:"esm",platform:"browser",target:"es2022",outfile:root+"/editor.js",minify:true});
console.log("Bundled browser UI and self-contained FFmpeg worker.");
