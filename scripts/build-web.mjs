import {mkdir,copyFile} from "node:fs/promises";
import {build} from "esbuild";
const root="public/editor";
await mkdir(root,{recursive:true});
await copyFile("node_modules/@ffmpeg/ffmpeg/dist/esm/worker.js",root+"/ffmpeg-worker.js");
await build({entryPoints:["web/editor.js"],bundle:true,format:"esm",platform:"browser",target:"es2022",outfile:root+"/editor.js",minify:true});
console.log("Bundled browser editor and local FFmpeg worker.");
