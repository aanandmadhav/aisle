/** Operator-only, bounded generation. Dry run by default; one product per run. */
import {mkdir,writeFile} from "node:fs/promises";
import path from "node:path";
const args=process.argv.slice(2);
const value=(name)=>args[args.indexOf(name)+1];
const image=value("--image"),id=value("--id");
if(!args.includes("--image")||!args.includes("--id")||!/^https:\/\//.test(image)||!/^[a-zA-Z0-9_-]{1,100}$/.test(id)){console.error("Usage: node --env-file=.env.local scripts/generate-model.mjs --image https://... --id product-id [--submit]");process.exit(1);}
const body={image_url:image,ai_model:"meshy-6",should_texture:true,enable_pbr:true,should_remesh:true,target_polycount:12000,target_formats:["glb"]};
if(!args.includes("--submit")){console.log(JSON.stringify({dryRun:true,note:"One paid Meshy generation. Review source image and provider credit cost before adding --submit.",request:body},null,2));process.exit(0);}
const key=process.env.MESHY_API_KEY;if(!key)throw new Error("MESHY_API_KEY is required.");
const root="https://api.meshy.ai/openapi/v1/image-to-3d";
const directory=path.resolve(".model-jobs");await mkdir(directory,{recursive:true});
const response=await fetch(root,{method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
if(!response.ok)throw new Error(`Meshy answered ${response.status}; no automatic retry was made.`);
const {result:task}=await response.json();await writeFile(path.join(directory,`${id}.json`),JSON.stringify({task,id,image},null,2));
console.log(`Task ${task} saved. Never re-submit just to check progress.`);
for(let i=0;i<120;i++){
 await new Promise(resolve=>setTimeout(resolve,10000));
 const poll=await fetch(`${root}/${task}`,{headers:{Authorization:`Bearer ${key}`},signal:AbortSignal.timeout(30000)});if(!poll.ok)throw new Error(`Polling failed: ${poll.status}. Saved task: ${task}`);
 const result=await poll.json();console.log(`${result.status}: ${result.progress??0}%`);
 if(result.status==="FAILED"||result.status==="CANCELED")throw new Error(`Generation ${result.status}. Inspect saved task before retrying.`);
 if(result.status==="SUCCEEDED"){
  await writeFile(path.join(directory,`${id}.json`),JSON.stringify({task,id,image,result},null,2));
  console.log(`Review and download the GLB from ${result.model_urls?.glb}. Save reviewed assets under public/models/, then map the product id in model-manifest.json. Provider links may expire.`);process.exit(0);
 }
}
console.log(`Still pending. Resume by retrieving ${root}/${task}; do not create a second paid task.`);
