/* Ultimate File Suite — client-side application */
(function(){
"use strict";
const $ = id => document.getElementById(id);
const state = {files:[],selectedId:null,outputs:[],urls:new Map(),editor:null,editorItemId:null,model:null,convertId:null,libraryDB:null,libraryDBPromise:null,persistEnabled:false,aiPipe:null,aiLoading:null,aiBackend:""};
const planCaps = {free:5,go:25,plus:25,pro:40,business:40,enterprise:40,edu:40};
const codeExt = new Set(("txt md markdown json jsonc jsonl xml html htm css scss js mjs cjs ts tsx jsx vue svelte py pyw java c h cpp hpp cs go rs php rb swift kt kts dart lua r rmd jl scala clj ex exs hs erl sql graphql gql sh bash zsh fish bat cmd ps1 ps2 yaml yml toml ini cfg conf log tex rst srt vtt ics env gitignore dockerfile makefile").split(" "));
const imageExt = new Set(("png jpg jpeg gif webp bmp avif svg tif tiff ico").split(" "));
const audioExt = new Set(("wav mp3 ogg oga webm flac aac m4a opus aiff aif mid midi").split(" "));
const videoExt = new Set(("mp4 webm mov m4v mkv avi mpg mpeg 3gp ogv").split(" "));
const modelExt = new Set(("stl obj glb gltf ply 3mf").split(" "));
const archiveExt = new Set(("zip epub").split(" "));
const spreadsheetExt = new Set(("csv tsv xls xlsx ods").split(" "));
const documentExt = new Set(("pdf doc docx odt rtf ppt pptx odp").split(" "));
const scriptCache = new Map();
let toastTimer = null;
function openLibraryDB(){
 if(state.libraryDB)return Promise.resolve(state.libraryDB);
 if(state.libraryDBPromise)return state.libraryDBPromise;
 state.libraryDBPromise=new Promise((resolve,reject)=>{
  if(!("indexedDB" in window)){reject(new Error("This browser does not support on-device storage."));return;}
  const req=indexedDB.open("ultimate-file-suite-library",1);
  req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains("files"))db.createObjectStore("files",{keyPath:"id"});};
  req.onsuccess=()=>{state.libraryDB=req.result;state.libraryDB.onversionchange=()=>{state.libraryDB.close();state.libraryDB=null;};resolve(state.libraryDB);};
  req.onerror=()=>reject(req.error||new Error("Could not open on-device storage."));
 });
 return state.libraryDBPromise;
}
async function persistItem(item){
 if(!state.persistEnabled||!item)return;
 try{
  const db=await openLibraryDB();
  await new Promise((resolve,reject)=>{
   const tx=db.transaction("files","readwrite");
   tx.objectStore("files").put({id:item.id,name:item.name,path:item.path,blob:item.blob,modified:!!item.modified,generated:!!item.generated,lastModified:item.file.lastModified||Date.now()});
   tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error("Save interrupted."));
  });
  $("libraryStatus").textContent="Saved on this device";
 }catch(error){
  state.persistEnabled=false;$("persistLibrary").checked=false;
  localStorage.setItem("ufs-persist-library","false");
  $("libraryStatus").textContent="On-device save unavailable";
  toast("Could not save the library: "+error.message);
 }
}
async function clearPersistedLibrary(){
 try{const db=await openLibraryDB();await new Promise((resolve,reject)=>{const tx=db.transaction("files","readwrite");tx.objectStore("files").clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
 catch(error){$("libraryStatus").textContent="Could not clear saved library";}
}
async function restorePersistedLibrary(){
 if(!state.persistEnabled)return;
 try{
  const db=await openLibraryDB();
  const records=await new Promise((resolve,reject)=>{const tx=db.transaction("files","readonly"),req=tx.objectStore("files").getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);});
  let restored=0;
  records.forEach(record=>{
   if(state.files.some(x=>x.id===record.id))return;
   const file=new File([record.blob],record.name,{type:record.blob.type||"application/octet-stream",lastModified:record.lastModified||Date.now()});
   state.files.push({id:record.id,file,blob:record.blob,name:record.name,path:record.path||record.name,modified:!!record.modified,generated:!!record.generated});
   restored++;
  });
  renderLibrary();updatePrepCount();updateConverter();
  if(!state.selectedId&&state.files.length)selectFile(state.files[0].id);
  refreshStudioModels();refreshAISources();updateModelConvertNudge();$("libraryStatus").textContent=restored?"Restored "+restored+" saved file"+(restored===1?"":"s"):"On-device library ready";
 }catch(error){
  state.persistEnabled=false;$("persistLibrary").checked=false;
  localStorage.setItem("ufs-persist-library","false");
  $("libraryStatus").textContent="Could not restore saved library";
  toast("Saved library could not be restored: "+error.message);
 }
}

function ext(name){const p=String(name||"").split(".");return p.length>1?p.pop().toLowerCase():"";}
function sizeText(n){if(!n)return "0 B";const u=["B","KB","MB","GB","TB"];let i=0;while(n>=1024&&i<u.length-1){n/=1024;i++;}return n.toFixed(i?1:0)+" "+u[i];}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600);}
function loadScript(src){if(scriptCache.has(src))return scriptCache.get(src);const p=new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=src;s.async=true;s.onload=()=>resolve();s.onerror=()=>reject(new Error("Could not load viewer component: "+src));document.head.appendChild(s);});scriptCache.set(src,p);return p;}
function loadStyle(src){if(document.querySelector('link[href="'+src+'"]'))return;const l=document.createElement("link");l.rel="stylesheet";l.href=src;document.head.appendChild(l);}
function blobUrl(item){if(!state.urls.has(item.id))state.urls.set(item.id,URL.createObjectURL(item.blob));return state.urls.get(item.id);}
function invalidateUrl(item){const u=state.urls.get(item.id);if(u)URL.revokeObjectURL(u);state.urls.delete(item.id);}
function category(item){const e=ext(item.name),m=(item.blob.type||item.file.type||"").toLowerCase();if(imageExt.has(e)||m.startsWith("image/"))return "image";if(audioExt.has(e)||videoExt.has(e)||m.startsWith("audio/")||m.startsWith("video/"))return "media";if(modelExt.has(e))return "model";if(archiveExt.has(e))return "archive";if(spreadsheetExt.has(e)||e==="pdf"||documentExt.has(e)||m.includes("pdf"))return "document";if(codeExt.has(e)||m.startsWith("text/")||m.includes("json")||m.includes("xml")||m.includes("javascript"))return "code";return "other";}
function isAudioItem(item){const e=ext(item.name),mime=(item.blob.type||"").toLowerCase();return mime.startsWith("audio/")||(audioExt.has(e)&&!videoExt.has(e));}
function typeLabel(item){const c=category(item);return ({image:"Image",media:isAudioItem(item)?"Audio":"Video",model:"3D model",archive:"Archive",document:"Document",code:"Text / code",other:"Other file"})[c];}
function iconFor(item){return ({image:"▧",media:"♫",model:"◈",archive:"▣",document:"▤",code:"⌘",other:"◇"})[category(item)];}
function itemById(id){return state.files.find(x=>x.id===id);}
function currentItem(){return itemById(state.selectedId);}
function addFiles(fileList){let added=0;Array.from(fileList||[]).forEach(file=>{const path=file.webkitRelativePath||file.name;const duplicate=state.files.some(x=>x.path===path&&x.blob.size===file.size&&x.file.lastModified===file.lastModified);if(duplicate)return;const item={id:(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random()),file:file,blob:file,name:file.name,path:path,modified:false};state.files.push(item);added++;persistItem(item);});renderLibrary();updatePrepCount();updateConverter();refreshStudioModels();refreshAISources();updateModelConvertNudge();if(!state.selectedId&&state.files.length)selectFile(state.files[0].id);if(added)toast(added+" file"+(added===1?"":"s")+" added to your library.");}
function addBlob(name,blob,select){const f=new File([blob],name,{type:blob.type||"application/octet-stream",lastModified:Date.now()});const item={id:(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random()),file:f,blob:blob,name:name,path:name,modified:false,generated:true};state.files.push(item);persistItem(item);renderLibrary();updatePrepCount();updateConverter();refreshStudioModels();refreshAISources();updateModelConvertNudge();if(select!==false)selectFile(item.id);return item;}
function downloadBlob(blob,name){const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name||"download";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);}
function downloadItem(item){if(item)downloadBlob(item.blob,item.name);}
function removeItem(id){const item=itemById(id);if(!item)return;if(state.persistEnabled){openLibraryDB().then(db=>new Promise(resolve=>{const tx=db.transaction("files","readwrite");tx.objectStore("files").delete(id);tx.oncomplete=resolve;tx.onerror=resolve;})).catch(()=>{$("libraryStatus").textContent="On-device save unavailable";});}invalidateUrl(item);state.files=state.files.filter(x=>x.id!==id);if(state.selectedId===id){state.selectedId=null;disposeEditor();disposeModel();placeViewerForItem(null);$("viewer").innerHTML="";$("viewer").classList.add("hidden");$("emptyWorkspace").classList.remove("hidden");$("activeName").textContent="Choose a file";$("activeMeta").textContent="Your preview and editing tools will appear here.";$("downloadCurrent").disabled=true;$("removeCurrent").disabled=true;}renderLibrary();updatePrepCount();updateConverter();refreshStudioModels();refreshAISources();updateModelConvertNudge();if(!state.selectedId&&state.files.length)selectFile(state.files[0].id);else if(!state.selectedId){placeViewerForItem(null);showView("workspace");}}
function clearLibrary(){if($("confirmClear").checked&&!confirm("Remove every file from the current library? Your original files on disk will not be deleted."))return;clearPersistedLibrary();state.urls.forEach(u=>URL.revokeObjectURL(u));state.urls.clear();state.files=[];state.selectedId=null;disposeEditor();disposeModel();placeViewerForItem(null);$("viewer").innerHTML="";$("viewer").classList.add("hidden");$("emptyWorkspace").classList.remove("hidden");$("activeName").textContent="Choose a file";$("activeMeta").textContent="Your preview and editing tools will appear here.";$("downloadCurrent").disabled=true;$("removeCurrent").disabled=true;renderLibrary();updatePrepCount();updateConverter();refreshStudioModels();refreshAISources();updateModelConvertNudge();showView("workspace");}
function renderLibrary(){const list=$("fileList"),q=$("searchFiles").value.trim().toLowerCase(),filter=$("typeFilter").value;list.innerHTML="";const files=state.files.filter(item=>{const c=category(item),ok=filter==="all"||filter===c||(filter==="document"&&c==="document")||(filter==="code"&&c==="code")||(filter==="media"&&c==="media");return ok&&(item.name.toLowerCase().includes(q)||item.path.toLowerCase().includes(q));});const sort=$("sortFiles")?.value||"name";files.sort((a,b)=>sort==="newest"?b.file.lastModified-a.file.lastModified:sort==="largest"?b.blob.size-a.blob.size:sort==="type"?category(a).localeCompare(category(b))||a.name.localeCompare(b.name):a.name.localeCompare(b.name));$("fileCount").textContent=String(state.files.length);$("libraryStatus").textContent=state.files.length?state.files.length+" local file"+(state.files.length===1?"":"s"):"Ready for files";
if(!files.length){const empty=document.createElement("div");empty.className="library-empty";empty.innerHTML=state.files.length?'<span>⌕</span><strong>No matching files</strong><small>Try another search or filter.</small>':'<span>▤</span><strong>Your library is empty</strong><small>Add files to start exploring.</small>';list.appendChild(empty);return;}
files.forEach(item=>{const row=document.createElement("button");row.type="button";row.className="file-row"+(item.id===state.selectedId?" selected":"");row.innerHTML='<span class="file-row-icon">'+iconFor(item)+'</span><span class="file-row-main"><span class="file-row-name">'+escapeHtml(item.name)+(item.modified?' •':'')+'</span><span class="file-row-meta">'+escapeHtml(sizeText(item.blob.size))+' · '+escapeHtml(typeLabel(item))+'</span></span><span class="file-row-ext">'+escapeHtml(ext(item.name)||"file")+'</span>';row.title=item.path;row.onclick=()=>selectFile(item.id);list.appendChild(row);});
}

function refreshStudioModels(){
 const select=$("studioModelSource");if(!select)return;
 const keep=select.value;select.innerHTML='<option value="">Choose a 3D model from your library</option>';
 state.files.filter(x=>category(x)==="model").forEach(item=>{const o=document.createElement("option");o.value=item.id;o.textContent=item.name+" · "+sizeText(item.blob.size);select.appendChild(o);});
 if(itemById(keep)&&category(itemById(keep))==="model")select.value=keep;else if(currentItem()&&category(currentItem())==="model")select.value=currentItem().id;
 $("studioOpenModel").disabled=!select.value;
}
function updateModelConvertNudge(){
 const hint=$("modelConvertHint"),button=$("modelConvertJump");if(!hint||!button)return;
 const models=state.files.filter(x=>category(x)==="model");
 hint.textContent=models.length?models.length+" 3D model"+(models.length===1?"":"s")+" in your library. Choose one here to preselect it in the converter above.":"Add an STL, OBJ, GLB, glTF, PLY or supported 3MF file to enable model conversion.";
 button.disabled=!models.length;
}
function jumpTo3DConversion(){
 const models=state.files.filter(x=>category(x)==="model");
 if(!models.length){$("modelConvertHint").textContent="Add a supported 3D model to your library first.";return;}
 const selected=currentItem();
 const item=selected&&category(selected)==="model"?selected:models[0];
 $("convertSource").value=item.id;state.convertId=item.id;updateConverter();
 $("converterCard").scrollIntoView({behavior:document.body.classList.contains("reduce-motion")?"auto":"smooth",block:"center"});
 $("convertSource").focus();
}
const AI_MODEL_ID="onnx-community/SmolLM2-360M-Instruct-ONNX";
const AI_RUNTIME_URL="https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";
function aiReadable(item){const e=ext(item.name);return category(item)==="code"||["csv","tsv","pdf","docx","xls","xlsx","ods"].includes(e);}
function refreshAISources(){
 const select=$("aiSource");if(!select)return;
 const keep=select.value;select.innerHTML='<option value="">Choose a text or data file</option>';
 state.files.filter(aiReadable).forEach(item=>{const o=document.createElement("option");o.value=item.id;o.textContent=item.name+" · "+sizeText(item.blob.size);select.appendChild(o);});
 if(itemById(keep)&&aiReadable(itemById(keep)))select.value=keep;
 updateAIControls();
}

async function readAIFile(item){
 const e=ext(item.name);
 if(e==="pdf"){
  const pdfjs=await loadPdfJs(),doc=await pdfjs.getDocument({data:await item.blob.arrayBuffer()}).promise;
  const pages=Math.min(doc.numPages,8);let text="";
  for(let n=1;n<=pages;n++){const page=await doc.getPage(n),content=await page.getTextContent();text+="\\n\\n[Page "+n+"]\\n"+content.items.map(x=>x.str).join(" ");}
  if(doc.numPages>pages)text+="\\n\\n["+ (doc.numPages-pages)+" additional pages not included.]";
  return text;
 }
 if(e==="docx"){
  await loadScript("https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js");
  const result=await window.mammoth.extractRawText({arrayBuffer:await item.blob.arrayBuffer()});
  return result.value;
 }
 if(["xls","xlsx","ods"].includes(e)){
  await loadScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js");
  const workbook=window.XLSX.read(await item.blob.arrayBuffer(),{type:"array"});
  return workbook.SheetNames.slice(0,3).map(name=>{
   const rows=window.XLSX.utils.sheet_to_json(workbook.Sheets[name],{header:1,defval:"",blankrows:false}).slice(0,80);
   return "[Sheet: "+name+"]\\n"+rows.map(row=>row.join(" | ")).join("\\n");
  }).join("\\n\\n");
 }
 return await item.blob.text();
}

function updateAIControls(){
 const loaded=!!state.aiPipe;
 if($("aiLoadModel")){$("aiLoadModel").disabled=loaded||!!state.aiLoading;$("aiLoadModel").textContent=loaded?"AI model ready":state.aiLoading?"Loading model…":"Download & enable AI";}
 if($("aiUnloadModel"))$("aiUnloadModel").disabled=!loaded;
 if($("aiRun"))$("aiRun").disabled=!loaded||!$("aiSource").value;
 if($("aiBackend"))$("aiBackend").textContent=loaded?"Running locally · "+state.aiBackend:"Not loaded";
}
function updateAIProgress(info){
 const status=$("aiModelStatus"),bar=$("aiProgress");if(!status)return;
 if(info&&typeof info==="object"){
  if(typeof info.progress==="number"&&bar)bar.value=Math.max(0,Math.min(100,info.progress));
  const file=info.file?String(info.file).split("/").pop():"";
  if(info.status==="progress")status.textContent="Downloading model files… "+Math.round(info.progress||0)+"%"+(file?" · "+file:"");
  else if(info.status==="initiate")status.textContent="Preparing "+(file||"model file")+"…";
  else if(info.status==="done")status.textContent="Downloaded "+(file||"model file")+".";
  else if(info.status)status.textContent="AI setup: "+info.status+(file?" · "+file:"");
 }
}
async function loadLocalAI(){
 if(state.aiPipe)return state.aiPipe;
 if(state.aiLoading)return state.aiLoading;
 $("aiLoadModel").disabled=true;$("aiProgress").value=0;
 $("aiModelStatus").textContent="Loading the browser AI runtime…";
 state.aiLoading=(async()=>{
  const lib=await import(AI_RUNTIME_URL),pipeline=lib.pipeline,env=lib.env;
  env.useBrowserCache=true;
  let useGPU=false;
  if(navigator.gpu){try{const adapter=await navigator.gpu.requestAdapter();useGPU=!!adapter;}catch(e){useGPU=false;}}
  const progress_callback=data=>updateAIProgress(data);
  let pipe=null;
  if(useGPU){
   try{
    $("aiModelStatus").textContent="WebGPU available. Downloading the GPU-optimized model…";
    pipe=await pipeline("text-generation",AI_MODEL_ID,{dtype:"q4f16",device:"webgpu",progress_callback});
    state.aiBackend="WebGPU";
   }catch(gpuError){
    $("aiModelStatus").textContent="GPU initialization was unavailable; switching to the compatibility CPU runtime…";
    pipe=await pipeline("text-generation",AI_MODEL_ID,{dtype:"q4",progress_callback});
    state.aiBackend="CPU / WASM";
   }
  }else{
   $("aiModelStatus").textContent="Using the compatibility CPU runtime. Downloading model files…";
   pipe=await pipeline("text-generation",AI_MODEL_ID,{dtype:"q4",progress_callback});
   state.aiBackend="CPU / WASM";
  }
  state.aiPipe=pipe;$("aiProgress").value=100;
  $("aiModelStatus").textContent="Ready. Prompts and selected text are processed in this browser.";
  updateAIControls();return pipe;
 })();
 try{return await state.aiLoading;}
 catch(error){$("aiModelStatus").textContent="AI setup failed: "+error.message;$("aiProgress").value=0;throw error;}
 finally{state.aiLoading=null;updateAIControls();}
}
async function unloadLocalAI(){
 if(!state.aiPipe)return;
 try{await state.aiPipe.dispose();}catch(error){}
 state.aiPipe=null;state.aiBackend="";
 $("aiModelStatus").textContent="Model unloaded from memory. Downloaded files may remain in browser cache.";
 $("aiProgress").value=0;updateAIControls();
}
async function runLocalAI(){
 const item=itemById($("aiSource").value);if(!item||!state.aiPipe)return;
 const button=$("aiRun");button.disabled=true;
 $("aiResponse").textContent="Reading the selected file locally…";
 try{
  const raw=await readAIFile(item),limit=6500;
  const excerpt=raw.length>limit?raw.slice(0,limit)+"\n\n[Input shortened to fit this lightweight model.]":raw;
  const instruction=$("aiInstruction").value.trim()||"Summarize this file, explain its purpose, and list useful next steps.";
  const prompt="<|im_start|>system\nYou are a concise productivity assistant inside a private file workspace. Be accurate, use only the supplied content, and say when information is missing.\n<|im_end|>\n<|im_start|>user\nTask: "+instruction+"\n\nFile name: "+item.name+"\n\nFile content:\n"+excerpt+"\n<|im_end|>\n<|im_start|>assistant\n";
  $("aiResponse").textContent="Working locally…";
  const result=await state.aiPipe(prompt,{max_new_tokens:180,do_sample:false});
  let generated=result&&result[0]?result[0].generated_text:"";
  if(Array.isArray(generated))generated=generated.map(part=>part.content||"").join("\n");
  let answer=String(generated||"");
  if(answer.startsWith(prompt))answer=answer.slice(prompt.length);
  answer=answer.replace(/<\|im_end\|>[\s\S]*$/,"").trim();
  $("aiResponse").textContent=answer||"The model returned an empty response. Try a shorter instruction or a smaller file.";
 }catch(error){$("aiResponse").textContent="AI task failed: "+error.message;}
 finally{updateAIControls();}
}

function placeViewerForItem(item){
 const workspace=$("view-workspace"),studio=$("studioModelViewerMount"),toolbar=$("fileToolbar"),viewer=$("viewer");
 if(item&&category(item)==="model"){
  if(studio){studio.appendChild(toolbar);studio.appendChild(viewer);}
 }else{
  if(workspace){workspace.insertBefore(toolbar,$("emptyWorkspace"));workspace.appendChild(viewer);}
 }
}
function showView(name){
 if(name==="workspace"&&currentItem()&&category(currentItem())==="model")name="3dstudio";
 disposeEditor();renderLibrary();
 document.querySelectorAll(".nav-tab").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
 document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+name));
 if(name==="convert"){updateConverter();updateModelConvertNudge();}
 if(name==="3dstudio"){refreshImage3DSource();refreshStudioModels();}
 if(name==="ai"){refreshAISources();updateAIControls();}
 if(name==="chatgpt")updatePrepCount();
}
function selectFile(id){const item=itemById(id);if(!item)return;disposeEditor();state.selectedId=id;placeViewerForItem(item);renderLibrary();showView(category(item)==="model"?"3dstudio":"workspace");renderViewer(item);updateConverter();}
function disposeEditor(){if(state.editorItemId){const old=itemById(state.editorItemId),value=state.editor?state.editor.getValue():($("codeEditor")?$("codeEditor").value:null);if(old&&value!==null){old.blob=new Blob([value],{type:old.blob.type||"text/plain;charset=utf-8"});old.modified=true;old.file=new File([old.blob],old.name,{type:old.blob.type,lastModified:Date.now()});persistItem(old);}}if(state.editor){try{state.editor.toTextArea();}catch(e){}state.editor=null;}state.editorItemId=null;}
function disposeModel(){if(state.model){try{if(state.model.resizeObserver)state.model.resizeObserver.disconnect();state.model.controls.dispose();state.model.renderer.dispose();if(state.model.renderer.domElement.parentNode)state.model.renderer.domElement.remove();}catch(e){}state.model=null;}}
function setToolbar(item){$("emptyWorkspace").classList.add("hidden");$("viewer").classList.remove("hidden");$("activeIcon").textContent=iconFor(item);$("activeName").textContent=item.name;$("activeMeta").textContent=typeLabel(item)+" · "+sizeText(item.blob.size)+(item.modified?" · Edited copy":" · "+(item.blob.type||"unknown MIME"));$("downloadCurrent").disabled=false;$("removeCurrent").disabled=false;}
async function renderViewer(item){disposeEditor();disposeModel();const box=$("viewer");box.innerHTML="";setToolbar(item);const c=category(item),e=ext(item);
if(c==="image")return renderImageViewer(item);
if(c==="media")return renderMediaViewer(item);
if(c==="model")return renderModelViewer(item);
if(c==="archive")return renderArchiveViewer(item);
if(e==="pdf")return renderPdfViewer(item);
if(spreadsheetExt.has(e))return renderSpreadsheetViewer(item);
if(e==="docx")return renderDocxViewer(item);if(e==="pptx"||e==="odt"||e==="odp")return renderOfficeXmlViewer(item);if(e==="rtf")return renderRtfViewer(item);
if(c==="code")return renderCodeViewer(item);
return renderGenericViewer(item);
}
function viewerHeading(title,desc,actions){const wrap=document.createElement("div");wrap.className="viewer-title";const text=document.createElement("div");text.innerHTML="<h3>"+escapeHtml(title)+"</h3><p>"+escapeHtml(desc||"")+"</p>";wrap.appendChild(text);if(actions){const a=document.createElement("div");a.className="viewer-actions";actions.forEach(x=>a.appendChild(x));wrap.appendChild(a);}return wrap;}
function actionButton(label,fn,cls){const b=document.createElement("button");b.className="button "+(cls||"subtle");b.textContent=label;b.onclick=fn;return b;}
function renderImageViewer(item){const box=$("viewer"),url=blobUrl(item);const heading=viewerHeading("Image studio","Preview and make non-destructive adjustments before saving a new copy.",[actionButton("Reset adjustments",()=>resetImageControls()),actionButton("Save edited copy",()=>saveImageEdits(item),"primary")]);box.appendChild(heading);const card=document.createElement("div");card.className="viewer-card";const stage=document.createElement("div");stage.className="image-stage";const img=document.createElement("img");img.id="imageEditPreview";img.src=url;img.alt=item.name;stage.appendChild(img);card.appendChild(stage);box.appendChild(card);
const panel=document.createElement("div");panel.className="image-edit-panel";panel.innerHTML='<div class="panel-heading"><strong>Image adjustments</strong><small>Applied only when you save a new copy</small></div><div class="image-controls"><div class="range-control"><label>Brightness <b id="brightnessValue">100%</b></label><input id="brightness" type="range" min="25" max="200" value="100"></div><div class="range-control"><label>Contrast <b id="contrastValue">100%</b></label><input id="contrast" type="range" min="25" max="200" value="100"></div><div class="range-control"><label>Saturation <b id="saturationValue">100%</b></label><input id="saturation" type="range" min="0" max="200" value="100"></div></div><div class="image-edit-actions"><button class="button subtle" id="rotateImage">Rotate 90°</button><button class="button subtle" id="flipImage">Flip horizontal</button><select id="imageSaveFormat"><option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option></select><span class="small-note">Animated GIFs are edited as a still frame.</span></div>';box.appendChild(panel);$("imageSaveFormat").value=localStorage.getItem("ufs-image-format")||"image/png";$("imageSaveFormat").addEventListener("change",()=>localStorage.setItem("ufs-image-format",$("imageSaveFormat").value));
["brightness","contrast","saturation"].forEach(k=>$(k).addEventListener("input",updateImageCss));$("rotateImage").onclick=()=>{const im=$("imageEditPreview");im.dataset.rotation=String(((+(im.dataset.rotation||0)+90)%360));im.style.transform="rotate("+im.dataset.rotation+"deg) scaleX("+(im.dataset.flip==="1"?-1:1)+")";};$("flipImage").onclick=()=>{const im=$("imageEditPreview");im.dataset.flip=im.dataset.flip==="1"?"0":"1";im.style.transform="rotate("+(im.dataset.rotation||0)+"deg) scaleX("+(im.dataset.flip==="1"?-1:1)+")";};}
function updateImageCss(){const b=+$("brightness").value,c=+$("contrast").value,s=+$("saturation").value;const im=$("imageEditPreview");if(im)im.style.filter="brightness("+b+"%) contrast("+c+"%) saturate("+s+"%)";$("brightnessValue").textContent=b+"%";$("contrastValue").textContent=c+"%";$("saturationValue").textContent=s+"%";}
function resetImageControls(){["brightness","contrast","saturation"].forEach(k=>{if($(k))$(k).value=100;});const im=$("imageEditPreview");if(im){im.style.filter="none";im.dataset.rotation="0";im.dataset.flip="0";im.style.transform="none";}updateImageCss();}
async function imageToCanvas(item){const im=new Image();const url=blobUrl(item);await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=()=>reject(new Error("This image format could not be decoded by your browser."));im.src=url;});const rot=+( $("imageEditPreview")?.dataset.rotation||0),flip=$("imageEditPreview")?.dataset.flip==="1";const w=im.naturalWidth,h=im.naturalHeight;if(w*h>100000000)throw new Error("This image is too large for safe in-browser editing.");const canvas=document.createElement("canvas");canvas.width=(rot%180)?h:w;canvas.height=(rot%180)?w:h;const ctx=canvas.getContext("2d");ctx.filter="brightness("+$("brightness").value+"%) contrast("+$("contrast").value+"%) saturate("+$("saturation").value+"%)";ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(rot*Math.PI/180);ctx.scale(flip?-1:1,1);ctx.drawImage(im,-w/2,-h/2);ctx.filter="none";return canvas;}
async function canvasBlob(canvas,mime,quality){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("The browser could not encode this image format.")),mime,quality));}
async function saveImageEdits(item){try{const c=await imageToCanvas(item),mime=$("imageSaveFormat").value,blob=await canvasBlob(c,mime,.94),suffix=mime==="image/jpeg"?"jpg":mime==="image/webp"?"webp":"png",name=item.name.replace(/\.[^.]+$/,"")+"-edited."+suffix;addBlob(name,blob,true);toast("Edited image saved as a new library file.");}catch(e){toast(e.message);}}
function renderMediaViewer(item){const box=$("viewer"),url=blobUrl(item);box.appendChild(viewerHeading("Media player","Playback uses codecs supported by your current browser."));const card=document.createElement("div");card.className="viewer-card media-view";const el=document.createElement(isAudioItem(item)?"audio":"video");el.controls=true;el.preload="metadata";el.src=url;if(el.tagName==="VIDEO"){el.playsInline=true;el.style.maxHeight="560px";}card.appendChild(el);box.appendChild(card);el.onerror=()=>toast("This browser cannot decode this media codec or container.");const facts=document.createElement("div");facts.className="file-facts";facts.innerHTML=factHtml("Format",e.toUpperCase())+factHtml("Size",sizeText(item.blob.size))+factHtml("MIME",item.blob.type||"Not identified");box.appendChild(facts);}
function factHtml(label,value){return '<div class="fact"><span>'+escapeHtml(label)+'</span><strong>'+escapeHtml(value)+'</strong></div>';}
async function renderPdfViewer(item){const box=$("viewer");box.appendChild(viewerHeading("PDF document","Native browser PDF preview. Use the document toolbar to zoom or print when supported.",[actionButton("Open separately",()=>window.open(blobUrl(item),"_blank","noopener"))]));const frame=document.createElement("iframe");frame.className="doc-frame viewer-card";frame.title=item.name;frame.src=blobUrl(item);box.appendChild(frame);const facts=document.createElement("div");facts.className="file-facts";facts.innerHTML=factHtml("Format","PDF")+factHtml("Size",sizeText(item.blob.size))+factHtml("Access","Local preview");box.appendChild(facts);}
async function loadCodeMirror(){const base="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/";loadStyle(base+"codemirror.min.css");await loadScript(base+"codemirror.min.js");const modes=["xml/xml.min.js","javascript/javascript.min.js","css/css.min.js","htmlmixed/htmlmixed.min.js","python/python.min.js","clike/clike.min.js","shell/shell.min.js","yaml/yaml.min.js","sql/sql.min.js"];for(const m of modes){try{await loadScript(base+"mode/"+m);}catch(e){}}return window.CodeMirror;}
function modeFor(e){if(["js","mjs","cjs","jsx","ts","tsx","json","jsonc"].includes(e))return e.startsWith("json")?"application/json":"javascript";if(["html","htm","xml","svg"].includes(e))return e==="html"||e==="htm"?"htmlmixed":"xml";if(["css","scss"].includes(e))return "css";if(["py","pyw"].includes(e))return "python";if(["java","c","cpp","h","hpp","cs","go","rs","kt"].includes(e))return "text/x-"+({cpp:"c++",h:"c",hpp:"c++",cs:"csharp",rs:"rust"}[e]||e);if(["sh","bash","zsh"].includes(e))return "shell";if(["yaml","yml"].includes(e))return "yaml";if(e==="sql")return "sql";return "text/plain";}
async function renderCodeViewer(item){const box=$("viewer");const e=ext(item.name);box.appendChild(viewerHeading("Code & text editor","Edit source text in place, then save or preview it in an isolated sandbox."));const card=document.createElement("div");card.className="viewer-card";const head=document.createElement("div");head.className="editor-head";head.innerHTML='<div><strong>EDITOR</strong><small id="editorState">Original file loaded</small></div><div class="editor-actions"><button class="button subtle" id="formatJson">Format JSON</button><button class="button subtle" id="previewCode">Preview</button><button class="button subtle" id="downloadText">Download</button><button class="button primary" id="saveText">Save copy</button></div>';const area=document.createElement("textarea");area.id="codeEditor";area.className="code-editor";area.spellcheck=false;area.setAttribute("aria-label","Source code editor");card.append(head,area);box.appendChild(card);const src=await item.blob.text();if(state.selectedId!==item.id)return;area.value=src;state.editorItemId=item.id;const update=()=>{const el=$("editorState");if(el)el.textContent="Unsaved changes";};area.addEventListener("input",update);$("saveText").onclick=()=>saveTextEditor(item);$("downloadText").onclick=()=>downloadBlob(new Blob([editorValue()],{type:item.blob.type||"text/plain;charset=utf-8"}),item.name);$("formatJson").onclick=()=>{try{const formatted=JSON.stringify(JSON.parse(editorValue()),null,2);setEditorValue(formatted);update();}catch(err){toast("This file is not valid JSON.");}};$("previewCode").onclick=()=>previewCode(item);
try{const CM=await loadCodeMirror();if(CM&&state.selectedId===item.id&&area.isConnected){state.editor=CM.fromTextArea(area,{lineNumbers:$("editorLineNumbers").checked,mode:modeFor(e),indentUnit:2,tabSize:2,lineWrapping:$("editorWordWrap").checked,viewportMargin:30});state.editorItemId=item.id;state.editor.on("change",update);state.editor.setSize("100%","480px");const size=+$("editorSize").value||14;state.editor.getWrapperElement().style.fontSize=size+"px";}}catch(err){console.info("Using native editor fallback.",err);}
}
function editorValue(){return state.editor?state.editor.getValue():($("codeEditor")?$("codeEditor").value:"");}
function setEditorValue(s){if(state.editor)state.editor.setValue(s);else if($("codeEditor"))$("codeEditor").value=s;}
function saveTextEditor(item){const value=editorValue();item.blob=new Blob([value],{type:item.blob.type||"text/plain;charset=utf-8"});item.modified=true;item.file=new File([item.blob],item.name,{type:item.blob.type,lastModified:Date.now()});invalidateUrl(item);$("editorState").textContent="Saved copy ready";$("activeMeta").textContent=typeLabel(item)+" · "+sizeText(item.blob.size)+" · Edited";renderLibrary();toast("Changes saved in the library. Download to keep a copy on disk.");}
function previewCode(item){const code=editorValue(),e=ext(item.name);let content=code;if(e==="md"||e==="markdown"){content="<html><body style='font:15px/1.6 system-ui;padding:24px;max-width:850px;margin:auto;color:#202a38'><pre style='white-space:pre-wrap'>"+escapeHtml(code)+"</pre></body></html>";}else if(e!=="html"&&e!=="htm"&&e!=="svg"){content="<html><body style='margin:0;background:#101722;color:#dce6f4'><pre style='white-space:pre-wrap;padding:18px;font:13px/1.6 monospace'>"+escapeHtml(code)+"</pre></body></html>";}
const wrap=document.createElement("section");wrap.className="viewer-card";wrap.style.marginTop="12px";const h=document.createElement("div");h.className="editor-head";h.innerHTML="<strong>PREVIEW · SANDBOXED</strong>";const frame=document.createElement("iframe");frame.className="code-preview";frame.setAttribute("sandbox","allow-scripts");frame.title="Isolated file preview";frame.srcdoc=content;wrap.append(h,frame);const old=$("liveCodePreview");if(old)old.remove();wrap.id="liveCodePreview";$("viewer").appendChild(wrap);wrap.scrollIntoView({behavior:"smooth",block:"nearest"});}
async function renderSpreadsheetViewer(item){const box=$("viewer");box.appendChild(viewerHeading("Spreadsheet viewer","Preview the first worksheet or delimited table."));const card=document.createElement("div");card.className="viewer-card data-table-wrap";card.id="sheetPreview";card.innerHTML='<div class="viewer-padding">Loading spreadsheet…</div>';box.appendChild(card);try{let rows=[],name="";if(ext(item.name)==="csv"||ext(item.name)==="tsv"){const text=await item.blob.text();rows=parseDelimited(text,ext(item.name)==="tsv"?"\t":",");name="Delimited file";}else{await loadScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js");const wb=XLSX.read(await item.blob.arrayBuffer(),{type:"array"});name=wb.SheetNames[0]||"Sheet 1";rows=XLSX.utils.sheet_to_json(wb.Sheets[name],{header:1,defval:""});}
card.innerHTML='<div class="editor-head"><strong>'+escapeHtml(name)+'</strong><small>'+rows.length+' rows shown</small></div>';const wrap=document.createElement("div");wrap.className="data-table-wrap";wrap.appendChild(makeTable(rows.slice(0,500)));card.appendChild(wrap);}catch(err){card.innerHTML='<div class="viewer-padding">Could not parse this spreadsheet: '+escapeHtml(err.message)+'</div>';}}
function parseDelimited(text,delimiter){const rows=[];let row=[],cell="",quoted=false;for(let i=0;i<text.length;i++){const ch=text[i];if(ch==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(ch===delimiter&&!quoted){row.push(cell);cell="";}else if((ch==="\n"||ch==="\r")&&!quoted){if(ch==="\r"&&text[i+1]==="\n")i++;row.push(cell);rows.push(row);row=[];cell="";}else cell+=ch;}if(cell.length||row.length){row.push(cell);rows.push(row);}return rows;}
function makeTable(rows){const table=document.createElement("table");table.className="data-table";if(!rows.length)return table;const thead=document.createElement("thead"),tr=document.createElement("tr");(rows[0]||[]).forEach(v=>{const th=document.createElement("th");th.textContent=String(v);tr.appendChild(th);});thead.appendChild(tr);table.appendChild(thead);const tb=document.createElement("tbody");rows.slice(1).forEach(row=>{const r=document.createElement("tr");(rows[0]||[]).forEach((_,i)=>{const td=document.createElement("td");td.textContent=String(row[i]??"");r.appendChild(td);});tb.appendChild(r);});table.appendChild(tb);return table;}
async function renderDocxViewer(item){const box=$("viewer");box.appendChild(viewerHeading("Word document","Text extraction preview. Complex page layout, embedded media and styling may not be preserved."));const card=document.createElement("div");card.className="viewer-card document-text";card.textContent="Loading document…";box.appendChild(card);try{await loadScript("https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js");const result=await mammoth.extractRawText({arrayBuffer:await item.blob.arrayBuffer()});card.textContent=result.value||"No readable text was found.";if(result.messages?.length)toast("Some document features were skipped in the text preview.");}catch(err){card.textContent="Could not read this DOCX file: "+err.message;}}
async function renderOfficeXmlViewer(item){const box=$("viewer");box.appendChild(viewerHeading(ext(item.name)==="pptx"?"Presentation preview":"OpenDocument preview","Extracted text content. Slide layout, embedded objects and advanced formatting are not recreated."));const card=document.createElement("div");card.className="viewer-card document-text";card.textContent="Reading document package…";box.appendChild(card);try{await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js");const zip=await JSZip.loadAsync(item.blob);let paths=[];if(ext(item.name)==="pptx")paths=Object.keys(zip.files).filter(p=>/^ppt\/slides\/slide[0-9]+\.xml$/.test(p)).sort((a,b)=>Number(a.match(/slide([0-9]+)/)[1])-Number(b.match(/slide([0-9]+)/)[1]));else paths=["content.xml"];let output="";for(let i=0;i<paths.length;i++){const entry=zip.file(paths[i]);if(!entry)continue;const xml=await entry.async("text"),doc=new DOMParser().parseFromString(xml,"application/xml"),nodes=ext(item.name)==="pptx"?doc.getElementsByTagNameNS("*","t"):doc.getElementsByTagNameNS("*","p"),values=Array.from(nodes).map(n=>n.textContent).filter(Boolean);output+=(ext(item.name)==="pptx"?"SLIDE "+(i+1)+"\n":"")+values.join(" ")+"\n\n";}card.textContent=output.trim()||"No readable text was found in this package.";}catch(err){card.textContent="Could not inspect this document package: "+err.message;}}
function renderRtfViewer(item){const box=$("viewer");box.appendChild(viewerHeading("Rich text document","Plain-text extraction preview. Rich formatting is not retained in this view."));const card=document.createElement("div");card.className="viewer-card document-text";box.appendChild(card);item.blob.text().then(t=>{const plain=t.replace(/\\'([0-9a-f]{2})/gi,(_,h)=>String.fromCharCode(parseInt(h,16))).replace(/\\par[d]?\b/g,"\n").replace(/\\tab\b/g,"\t").replace(/\\[a-z]+-?\d* ?/gi,"").replace(/[{}]/g,"");card.textContent=plain;});}
async function renderArchiveViewer(item){const box=$("viewer");box.appendChild(viewerHeading("Archive inspector","Browse and extract individual files. Nothing is unpacked to your device automatically."));const card=document.createElement("div");card.className="viewer-card viewer-padding";card.id="archiveContents";card.textContent="Loading archive index…";box.appendChild(card);try{await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js");const zip=await JSZip.loadAsync(item.blob);card.innerHTML="";const entries=Object.values(zip.files).filter(f=>!f.dir);const summary=document.createElement("div");summary.className="panel-heading";summary.innerHTML="<strong>"+entries.length+" files inside</strong><small>Choose an entry to extract it</small>";card.appendChild(summary);const list=document.createElement("div");list.className="archive-list";entries.forEach(f=>{const row=document.createElement("div");row.className="archive-entry";const name=document.createElement("span");name.textContent=f.name;const btn=actionButton("Extract",async()=>{try{const blob=await f.async("blob");const out=addBlob(f.name.split("/").pop()||"extracted-file",blob,true);toast("Extracted "+out.name+" into your library.");}catch(e){toast(e.message);}});row.append(name,btn);list.appendChild(row);});card.appendChild(list);if(!entries.length)card.textContent="This archive contains no files.";}catch(err){card.textContent="Could not read this ZIP archive: "+err.message;}}
async function renderModelViewer(item){const box=$("viewer");box.appendChild(viewerHeading("3D model studio","Orbit, zoom, scale and rotate the model. Export a transformed copy; this is not a mesh sculpting tool."));const stage=document.createElement("div");stage.className="viewer-card model-stage";stage.id="modelStage";stage.innerHTML='<div class="model-hint">Drag to orbit · scroll to zoom · right-drag to pan</div>';box.appendChild(stage);const facts=document.createElement("div");facts.className="file-facts";facts.innerHTML=factHtml("Format",ext(item.name).toUpperCase())+factHtml("Size",sizeText(item.blob.size))+factHtml("Preview","WebGL");box.appendChild(facts);try{await createModelScene(item,stage);const panel=document.createElement("div");panel.className="image-edit-panel";panel.innerHTML='<div class="panel-heading"><strong>TRANSFORM MODEL</strong><small>Transforms are applied when you export</small></div><div class="image-controls"><div class="range-control"><label>Scale <b id="modelScaleValue">100%</b></label><input id="modelScale" type="range" min="10" max="300" value="100"></div><div class="range-control"><label>Rotate X <b id="modelRotateXValue">0°</b></label><input id="modelRotateX" type="range" min="-180" max="180" value="0"></div><div class="range-control"><label>Rotate Y <b id="modelRotateYValue">0°</b></label><input id="modelRotateY" type="range" min="-180" max="180" value="0"></div><div class="range-control"><label>Rotate Z <b id="modelRotateZValue">0°</b></label><input id="modelRotateZ" type="range" min="-180" max="180" value="0"></div></div><div class="image-edit-actions"><button class="button subtle" id="resetModelTransform">Reset transforms</button><select id="modelExportFormat"><option value="stl">STL</option><option value="obj">OBJ</option><option value="glb">GLB</option></select><button class="button primary" id="saveModelTransform">Export transformed model</button></div>';box.appendChild(panel);["modelScale","modelRotateX","modelRotateY","modelRotateZ"].forEach(id=>$(id).addEventListener("input",applyModelTransforms));$("resetModelTransform").onclick=()=>{["modelScale","modelRotateX","modelRotateY","modelRotateZ"].forEach((id,i)=>$(id).value=[100,0,0,0][i]);applyModelTransforms();};$("saveModelTransform").onclick=()=>saveTransformedModel(item);}catch(err){stage.innerHTML='<div class="viewer-padding">3D preview unavailable: '+escapeHtml(err.message)+'</div>';}}
let threeMods=null;
async function getThree(){if(threeMods)return threeMods;threeMods=Promise.all([import("three"),import("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js"),import("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/STLLoader.js"),import("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/OBJLoader.js"),import("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js"),import("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/PLYLoader.js"),import("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/exporters/STLExporter.js"),import("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/exporters/OBJExporter.js"),import("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/exporters/GLTFExporter.js"),import("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/exporters/PLYExporter.js")]).then(a=>({THREE:a[0],OrbitControls:a[1].OrbitControls,STLLoader:a[2].STLLoader,OBJLoader:a[3].OBJLoader,GLTFLoader:a[4].GLTFLoader,PLYLoader:a[5].PLYLoader,STLExporter:a[6].STLExporter,OBJExporter:a[7].OBJExporter,GLTFExporter:a[8].GLTFExporter,PLYExporter:a[9].PLYExporter})).catch(e=>{threeMods=null;throw e;});return threeMods;}
async function parseModel(item,mods){const e=ext(item.name),buf=await item.blob.arrayBuffer();let group=new mods.THREE.Group();if(e==="stl"){const geo=new mods.STLLoader().parse(buf);geo.computeVertexNormals();group.add(new mods.THREE.Mesh(geo,new mods.THREE.MeshStandardMaterial({color:0x9eafcf,metalness:.28,roughness:.42,side:mods.THREE.DoubleSide})));}else if(e==="ply"){const geo=new mods.PLYLoader().parse(buf);geo.computeVertexNormals();group.add(new mods.THREE.Mesh(geo,new mods.THREE.MeshStandardMaterial({color:0x9eafcf,metalness:.18,roughness:.5,side:mods.THREE.DoubleSide})));}else if(e==="obj"){group=new mods.OBJLoader().parse(await item.blob.text());group.traverse(o=>{if(o.isMesh){o.material=new mods.THREE.MeshStandardMaterial({color:0x9eafcf,metalness:.18,roughness:.55,side:mods.THREE.DoubleSide});}});}else if(e==="glb"||e==="gltf"){const loader=new mods.GLTFLoader();const gltf=await new Promise((resolve,reject)=>loader.parse(buf,"",resolve,reject));group.add(gltf.scene);}else if(e==="3mf"){const mod=await import("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/3MFLoader.js");const parsed=new mod.ThreeMFLoader().parse(buf);group.add(parsed);}else throw new Error("No built-in reader for this 3D extension.");return group;}
async function createModelScene(item,container){const m=await getThree();if(state.selectedId!==item.id||!container.isConnected)return;const THREE=m.THREE,scene=new THREE.Scene();scene.background=new THREE.Color(0x0d1723);const camera=new THREE.PerspectiveCamera(42,container.clientWidth/container.clientHeight,.01,100000);camera.position.set(4,3,5);const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.setSize(container.clientWidth,container.clientHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;container.prepend(renderer.domElement);scene.add(new THREE.HemisphereLight(0xddeaff,0x39465b,2.1));const light=new THREE.DirectionalLight(0xffffff,2.2);light.position.set(5,8,6);scene.add(light);const controls=new m.OrbitControls(camera,renderer.domElement);controls.enableDamping=true;const group=await parseModel(item,m);scene.add(group);const model={THREE:THREE,scene:scene,camera:camera,renderer:renderer,controls:controls,group:group,container:container};state.model=model;fitModelCamera();const animate=()=>{if(state.model!==model||!container.isConnected)return;controls.update();renderer.render(scene,camera);requestAnimationFrame(animate);};animate();const resize=()=>{if(!container.isConnected)return;camera.aspect=container.clientWidth/container.clientHeight;camera.updateProjectionMatrix();renderer.setSize(container.clientWidth,container.clientHeight);};const observer=new ResizeObserver(resize);observer.observe(container);model.resizeObserver=observer;}
function fitModelCamera(){const m=state.model;if(!m)return;const T=m.THREE;m.group.position.set(0,0,0);const b=new T.Box3().setFromObject(m.group),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3()),max=Math.max(size.x,size.y,size.z)||1;m.group.position.set(-center.x,-center.y,-center.z);m.camera.position.set(max*1.7,max*1.25,max*1.8);m.camera.near=Math.max(max/1000,.001);m.camera.far=max*100;m.camera.updateProjectionMatrix();m.controls.target.set(0,0,0);m.controls.update();}
function applyModelTransforms(){const m=state.model;if(!m)return;const scale=+$("modelScale").value/100,x=+$("modelRotateX").value,y=+$("modelRotateY").value,z=+$("modelRotateZ").value;m.group.scale.setScalar(scale);m.group.rotation.set(x*Math.PI/180,y*Math.PI/180,z*Math.PI/180);$("modelScaleValue").textContent=Math.round(scale*100)+"%";$("modelRotateXValue").textContent=x+"°";$("modelRotateYValue").textContent=y+"°";$("modelRotateZValue").textContent=z+"°";}
async function saveTransformedModel(item){if(!state.model)return;const format=$("modelExportFormat").value,mods=await getThree(),scene=new mods.THREE.Scene(),clone=state.model.group.clone(true);clone.traverse(o=>{if(o.isMesh&&o.geometry)o.geometry=o.geometry.clone();if(o.material)o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();});scene.add(clone);let blob,name,base=item.name.replace(/\.[^.]+$/,"");if(format==="obj"){blob=new Blob([new mods.OBJExporter().parse(scene)],{type:"text/plain"});name=base+"-transformed.obj";}else if(format==="stl"){const data=new mods.STLExporter().parse(scene,{binary:true});blob=new Blob([data],{type:"model/stl"});name=base+"-transformed.stl";}else{const data=await new Promise((resolve,reject)=>new mods.GLTFExporter().parse(scene,resolve,reject,{binary:true,onlyVisible:true}));blob=new Blob([data],{type:"model/gltf-binary"});name=base+"-transformed.glb";}addBlob(name,blob,true);toast("Transformed model exported as a new file.");}
function renderGenericViewer(item){const box=$("viewer");box.appendChild(viewerHeading("File inspector","This format has no specialized renderer loaded. Inspect its metadata or raw bytes."));const facts=document.createElement("div");facts.className="file-facts";facts.innerHTML=factHtml("Name",item.name)+factHtml("Extension",ext(item.name)||"None")+factHtml("MIME type",item.blob.type||"Unknown")+factHtml("Size",sizeText(item.blob.size))+factHtml("Modified",item.modified?"Yes":"No")+factHtml("Preview","Hex / binary");box.appendChild(facts);const card=document.createElement("div");card.className="viewer-card";card.style.marginTop="12px";const head=document.createElement("div");head.className="editor-head";head.innerHTML="<strong>RAW BYTE INSPECTOR</strong><small>First 4 KB</small>";const pre=document.createElement("pre");pre.className="hex-view";pre.textContent="Loading bytes…";card.append(head,pre);box.appendChild(card);item.blob.slice(0,4096).arrayBuffer().then(buf=>{const bytes=new Uint8Array(buf),lines=[];for(let i=0;i<bytes.length;i+=16){const slice=bytes.slice(i,i+16),hex=Array.from(slice).map(x=>x.toString(16).padStart(2,"0")).join(" ").padEnd(47," "),ascii=Array.from(slice).map(x=>x>=32&&x<=126?String.fromCharCode(x):".").join("");lines.push(i.toString(16).padStart(8,"0")+"  "+hex+"  "+ascii);}pre.textContent=lines.join("\n")||"Empty file";});}

function supportedTargets(item){const e=ext(item.name),c=category(item);let targets=[];if(c==="image")targets=["png","jpg","webp","pdf","stl","obj","glb"];else if(e==="svg")targets=["png","pdf","stl","obj","glb"];else if(c==="model")targets=["stl","obj","glb","ply"];else if(e==="csv"||e==="tsv")targets=["json","xlsx","html","txt"];else if(["xlsx","xls","ods"].includes(e))targets=["csv","json","html","xlsx"];else if(e==="pdf")targets=["txt","png"];else if(e==="docx")targets=["txt","html"];else if(c==="code"){targets=["txt","html","pdf"];if(e==="json"||e==="jsonc")targets.unshift("json");}return targets.filter(t=>t!==e||(e==="json"&&t==="json"));}
function updateConverter(){const source=$("convertSource");if(!source)return;const preferred=state.convertId||state.selectedId;source.innerHTML='<option value="">Choose a file from your library</option>';state.files.forEach(item=>{const o=document.createElement("option");o.value=item.id;o.textContent=item.name;source.appendChild(o);});if(preferred&&itemById(preferred))source.value=preferred;const item=itemById(source.value);const target=$("convertTarget");target.innerHTML="";if(!item){target.disabled=true;target.innerHTML='<option value="">Select a source first</option>';$("sourceFormat").textContent="No source selected";$("targetFormat").textContent="Available formats appear here";$("convertButton").disabled=true;$("compatibilityNote").lastElementChild.textContent="Conversion options depend on the source format. Unsupported routes are not offered.";return;}state.convertId=item.id;const options=supportedTargets(item);$("sourceFormat").textContent=ext(item.name).toUpperCase()+" · "+sizeText(item.blob.size);if(!options.length){target.disabled=true;target.innerHTML='<option value="">No built-in converter for this file</option>';$("targetFormat").textContent="Original format remains available";$("convertButton").disabled=true;$("compatibilityNote").lastElementChild.textContent="This format can still be previewed or downloaded, but no compatible converter is currently built in.";return;}target.disabled=false;options.forEach(t=>{const o=document.createElement("option");o.value=t;o.textContent=t.toUpperCase();target.appendChild(o);});$("targetFormat").textContent=options.length+" compatible output"+(options.length===1?"":"s");$("convertButton").disabled=false;$("compatibilityNote").lastElementChild.textContent="Available: "+options.map(x=>x.toUpperCase()).join(", ")+". Each conversion is handled locally and the original stays unchanged.";$("conversionDescription").textContent="Output: "+item.name.replace(/\.[^.]+$/,"")+"."+target.value+" · added as a new file in your library.";}
function updateConversionDescription(){const item=itemById($("convertSource").value);if(item)$("conversionDescription").textContent="Output: "+item.name.replace(/\.[^.]+$/,"")+"."+ $("convertTarget").value+" · added as a new file in your library.";}
async function convertSelected(){const item=itemById($("convertSource").value),target=$("convertTarget").value;if(!item||!target)return;const button=$("convertButton");button.disabled=true;$("conversionStatus").textContent="Preparing "+target.toUpperCase()+"…";try{let result=await convertFile(item,target);if(!result)throw new Error("The converter did not produce an output.");const out=addBlob(result.name,result.blob,true);$("conversionStatus").textContent="Created "+out.name+" ("+sizeText(out.blob.size)+").";showView("workspace");toast("Conversion complete.");}catch(e){$("conversionStatus").textContent="Conversion failed: "+e.message;toast("Could not convert this file.");}finally{button.disabled=false;updateConverter();}}
async function convertFile(item,target){const e=ext(item.name),base=item.name.replace(/\.[^.]+$/,"");if((category(item)==="image"||e==="svg")&&["stl","obj","glb"].includes(target))return convertRasterTo3D(item,target,base);if(category(item)==="image")return convertImage(item,target,base);if(category(item)==="model")return convertModel(item,target,base);if(e==="pdf")return convertPdf(item,target,base);if(e==="docx")return convertDocx(item,target,base);if(spreadsheetExt.has(e))return convertSheet(item,target,base);if(category(item)==="code")return convertText(item,target,base);throw new Error("No converter is available for this source type.");}
async function decodeImage(item){const im=new Image();const url=blobUrl(item);await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=()=>reject(new Error("The browser cannot decode this image format."));im.src=url;});return im;}
async function convertImage(item,target,base){const im=await decodeImage(item),c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;if(c.width*c.height>100000000)throw new Error("Image exceeds the safe canvas size.");c.getContext("2d").drawImage(im,0,0);if(target==="pdf"){await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");const pdf=new window.jspdf.jsPDF({orientation:c.width>=c.height?"landscape":"portrait",unit:"pt",format:[c.width,c.height]});const data=c.toDataURL("image/jpeg",.94);pdf.addImage(data,"JPEG",0,0,c.width,c.height);return {name:base+".pdf",blob:pdf.output("blob")};}const mime=target==="jpg"?"image/jpeg":target==="webp"?"image/webp":"image/png";const blob=await canvasBlob(c,mime,.94);return {name:base+"."+target,blob:blob};}
async function loadPdfJs(){await loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");window.pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";return window.pdfjsLib;}
async function convertPdf(item,target,base){const pdfjs=await loadPdfJs(),doc=await pdfjs.getDocument({data:await item.blob.arrayBuffer()}).promise;if(target==="txt"){let text="";for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i),content=await page.getTextContent();text+="\n\n--- Page "+i+" ---\n"+content.items.map(x=>x.str).join(" ");}return {name:base+".txt",blob:new Blob([text],{type:"text/plain;charset=utf-8"})};}const page=await doc.getPage(1),viewport=page.getViewport({scale:2}),canvas=document.createElement("canvas");canvas.width=viewport.width;canvas.height=viewport.height;await page.render({canvasContext:canvas.getContext("2d"),viewport:viewport}).promise;return {name:base+"-page-1.png",blob:await canvasBlob(canvas,"image/png")};}
async function convertDocx(item,target,base){await loadScript("https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js");if(target==="txt"){const r=await mammoth.extractRawText({arrayBuffer:await item.blob.arrayBuffer()});return {name:base+".txt",blob:new Blob([r.value],{type:"text/plain;charset=utf-8"})};}const r=await mammoth.convertToHtml({arrayBuffer:await item.blob.arrayBuffer()});const html="<!doctype html><meta charset='utf-8'><article>"+r.value+"</article>";return {name:base+".html",blob:new Blob([html],{type:"text/html;charset=utf-8"})};}
async function convertSheet(item,target,base){await loadScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js");const wb=XLSX.read(await item.blob.arrayBuffer(),{type:"array"}),ws=wb.Sheets[wb.SheetNames[0]],rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:""});if(target==="json")return {name:base+".json",blob:new Blob([JSON.stringify(XLSX.utils.sheet_to_json(ws),null,2)],{type:"application/json"})};if(target==="html")return {name:base+".html",blob:new Blob([XLSX.utils.sheet_to_html(ws)],{type:"text/html"})};if(target==="txt")return {name:base+".txt",blob:new Blob([rows.map(r=>r.join("\t")).join("\n")],{type:"text/plain"})};if(target==="csv"){const csv=XLSX.utils.sheet_to_csv(ws);return {name:base+".csv",blob:new Blob([csv],{type:"text/csv;charset=utf-8"})};}if(target==="xlsx"){const out=XLSX.write(wb,{bookType:"xlsx",type:"array"});return {name:base+".xlsx",blob:new Blob([out],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})};}if(target==="json"||target==="html")return null;const newBook=XLSX.utils.book_new();XLSX.utils.book_append_sheet(newBook,ws,"Sheet1");return {name:base+".xlsx",blob:new Blob([XLSX.write(newBook,{bookType:"xlsx",type:"array"})],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})};}
async function convertText(item,target,base){const text=await item.blob.text(),e=ext(item.name);if(target==="json"){const parsed=JSON.parse(text);return {name:base+".json",blob:new Blob([JSON.stringify(parsed,null,2)],{type:"application/json"})};}if(target==="txt"){let output=text;if(e==="html"||e==="htm"){const d=new DOMParser().parseFromString(text,"text/html");output=d.body.textContent||"";}return {name:base+".txt",blob:new Blob([output],{type:"text/plain;charset=utf-8"})};}if(target==="html"){let body;if(e==="md"||e==="markdown")body="<pre>"+escapeHtml(text)+"</pre>";else body="<pre>"+escapeHtml(text)+"</pre>";const html="<!doctype html><meta charset='utf-8'><style>body{font:14px/1.7 system-ui;max-width:1000px;margin:36px auto;padding:0 20px}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style>"+body;return {name:base+".html",blob:new Blob([html],{type:"text/html;charset=utf-8"})};}if(target==="pdf"){await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");const pdf=new window.jspdf.jsPDF(),lines=pdf.splitTextToSize(text,175);let y=16;lines.forEach(line=>{if(y>280){pdf.addPage();y=16;}pdf.text(line,15,y);y+=6;});return {name:base+".pdf",blob:pdf.output("blob")};}throw new Error("Unsupported text conversion.");}
async function convertRasterTo3D(item,target,base){const im=await decodeImage(item),max=320,scale=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),canvas=document.createElement("canvas");canvas.width=Math.max(2,Math.round(im.naturalWidth*scale));canvas.height=Math.max(2,Math.round(im.naturalHeight*scale));const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.drawImage(im,0,0,canvas.width,canvas.height);const w=100,h=Math.max(5,Math.min(400,100*canvas.height/canvas.width));const settings={detail:Math.max(48,Math.min(320,canvas.width)),width:w,height:h,keyring:false,base:1,relief:3,mode:"heightmap",shape:"flat",invert:false,contrast:1,smooth:0,removeBg:false,tolerance:0,bg:[255,255,255],baseType:"rect",sameHeight:false,depthCurve:"linear",gamma:1,variableDepth:false,minDepth:0,maxDepth:1,mirror:false};const m=await getThree(),result=image3DGeometry(m,ctx.getImageData(0,0,canvas.width,canvas.height),w,h,settings),mesh=new m.THREE.Mesh(result.geometry,new m.THREE.MeshStandardMaterial({color:0xb9b9b9,side:m.THREE.DoubleSide})),scene=new m.THREE.Scene();scene.add(mesh);if(target==="obj"){const txt=new m.OBJExporter().parse(scene);return {name:base+".obj",blob:new Blob([txt],{type:"text/plain"})};}if(target==="stl"){const data=new m.STLExporter().parse(scene,{binary:true});return {name:base+".stl",blob:new Blob([data],{type:"model/stl"})};}const data=await new Promise((resolve,reject)=>new m.GLTFExporter().parse(scene,resolve,reject,{binary:true}));return {name:base+".glb",blob:new Blob([data],{type:"model/gltf-binary"})};}
async function convertModel(item,target,base){const m=await getThree(),group=await parseModel(item,m),scene=new m.THREE.Scene();scene.add(group);if(target==="ply"){const data=new m.PLYExporter().parse(scene,{binary:true});return {name:base+".ply",blob:new Blob([data],{type:"application/octet-stream"})};}if(target==="obj"){const txt=new m.OBJExporter().parse(scene);return {name:base+".obj",blob:new Blob([txt],{type:"text/plain"})};}if(target==="stl"){const data=new m.STLExporter().parse(scene,{binary:true});return {name:base+".stl",blob:new Blob([data],{type:"model/stl"})};}const exporter=new m.GLTFExporter();const data=await new Promise((resolve,reject)=>exporter.parse(scene,resolve,reject,{binary:true,onlyVisible:true}));return {name:base+".glb",blob:new Blob([data],{type:"model/gltf-binary"})};}

function updatePrepCount(){const n=state.files.length;$("prepFileCount").textContent=n+" file"+(n===1?"":"s")+" in library";$("prepGuidance").textContent=n?"Preparation uses the files currently in your library.":"Add files in the library first.";$("runPrep").disabled=!n;const cap=planCaps[$("chatgptPlan").value]||5;$("planDescription").textContent="Suggested grouping: "+cap+" output files per Project batch. This is an organizer, not a live account-limit check.";}
function addOutput(name,blob,sourceCount,desc){state.outputs.push({name:name,blob:blob,count:sourceCount||1,description:desc||""});}
function bundlePlanGroups(){const cap=planCaps[$("chatgptPlan").value]||5;const groups=[];for(let i=0;i<state.outputs.length;i+=cap)groups.push(state.outputs.slice(i,i+cap));return groups;}
function renderPrepOutputs(){const wrap=$("prepOutputs");wrap.innerHTML="";const groups=bundlePlanGroups();if(!state.outputs.length){wrap.innerHTML='<div class="outputs-empty">No prepared files yet.</div>';$("outputSummary").textContent="Your generated files will appear here.";return;}groups.forEach((group,i)=>{const sec=document.createElement("section");sec.className="output-group";sec.style.cssText="border:1px solid var(--line);border-radius:10px;padding:10px;background:var(--panel);";const h=document.createElement("div");h.className="output-heading";h.innerHTML="<div><h3>Upload batch "+(i+1)+"</h3><p>"+group.length+" files · suggested cap "+(planCaps[$("chatgptPlan").value]||5)+" · "+escapeHtml($("chatgptPlan").selectedOptions[0].text)+" plan</p></div>";const dl=actionButton("Download batch",()=>group.forEach((o,j)=>setTimeout(()=>downloadBlob(o.blob,o.name),j*350)));h.appendChild(dl);sec.appendChild(h);group.forEach(o=>{const row=document.createElement("div");row.className="output-item";const info=document.createElement("div");info.innerHTML="<strong>"+escapeHtml(o.name)+"</strong><small>"+escapeHtml(sizeText(o.blob.size)+" · "+o.count+" source item(s) · "+o.description)+"</small>";const btn=actionButton("Download",()=>downloadBlob(o.blob,o.name));row.append(info,btn);sec.appendChild(row);});wrap.appendChild(sec);});$("outputSummary").textContent=state.outputs.length+" prepared files in "+groups.length+" upload batch"+(groups.length===1?"":"es")+". Plan selection reorganizes batches only.";}
function prepImageOptions(){return {cols:+$("sheetColumns").value||2,tile:+$("tileSize").value||2400,limit:(+$("imageLimit").value||19)*1048576,format:$("sheetFormat").value};}
async function makeContactSheets(items){const opts=prepImageOptions(),loaded=[];for(let i=0;i<items.length;i++){const im=await decodeImage(items[i]);loaded.push({item:items[i],im:im});$("prepProgress").style.width=(5+20*(i+1)/items.length)+"%";}let sequence=1;async function renderAndAdd(batch,scale){scale=scale||1;const cols=opts.cols,pad=24,gap=20,label=36,tile=Math.max(300,Math.round(opts.tile*scale)),dims=batch.map(x=>{const k=Math.min(1,tile/Math.max(x.im.naturalWidth,x.im.naturalHeight));return {w:Math.max(1,Math.round(x.im.naturalWidth*k)),h:Math.max(1,Math.round(x.im.naturalHeight*k))};}),rows=Math.ceil(batch.length/cols),cellW=Math.max(...dims.map(x=>x.w)),rowHeights=[];for(let r=0;r<rows;r++)rowHeights.push(Math.max(...dims.slice(r*cols,(r+1)*cols).map(x=>x.h))+label);const canvas=document.createElement("canvas");canvas.width=pad*2+cols*cellW+gap*(cols-1);canvas.height=pad*2+rowHeights.reduce((a,b)=>a+b,0)+gap*(rows-1);if(canvas.width*canvas.height>100000000){if(batch.length>1){const mid=Math.ceil(batch.length/2);await renderAndAdd(batch.slice(0,mid),scale);await renderAndAdd(batch.slice(mid),scale);return;}if(scale>.25){await renderAndAdd(batch,scale*.7);return;}throw new Error("This image exceeds the safe browser canvas size.");}const ctx=canvas.getContext("2d");ctx.fillStyle="#eef1f6";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.font="600 13px system-ui";let y=pad;for(let r=0;r<rows;r++){for(let j=0;j<cols;j++){const idx=r*cols+j;if(idx>=batch.length)break;const d=dims[idx],x=pad+j*(cellW+gap),slot=rowHeights[r]-label;ctx.fillStyle="#fff";ctx.fillRect(x,y,cellW,rowHeights[r]);ctx.fillStyle="#f5f6f8";ctx.fillRect(x,y,cellW,slot);ctx.drawImage(batch[idx].im,x+(cellW-d.w)/2,y+(slot-d.h)/2,d.w,d.h);ctx.fillStyle="#293448";let nm=batch[idx].item.name;while(ctx.measureText(nm).width>cellW-12&&nm.length>10)nm=nm.slice(0,-5)+"…";ctx.fillText(nm,x+7,y+slot+9,cellW-14);}y+=rowHeights[r]+gap;}const mime=opts.format==="jpeg"?"image/jpeg":"image/png",blob=await canvasBlob(canvas,mime,.93);if(blob.size>opts.limit){if(batch.length>1){const mid=Math.ceil(batch.length/2);await renderAndAdd(batch.slice(0,mid),scale);await renderAndAdd(batch.slice(mid),scale);return;}if(scale>.25){await renderAndAdd(batch,scale*.75);return;}throw new Error("A single image sheet is larger than the selected size cap. Increase the cap or choose a smaller tile size.");}addOutput("chatgpt-images-"+String(sequence++).padStart(2,"0")+(blob.type==="image/jpeg"?".jpg":".png"),blob,batch.length,"Labeled image sheet");}const groupSize=Math.max(1,opts.cols*3);for(let i=0;i<loaded.length;i+=groupSize)await renderAndAdd(loaded.slice(i,i+groupSize),1);}
async function makeTextBundle(items){const max=(+$("textLimit").value||450)*1048576,parts=[];let current="",size=0,no=1;for(const item of items){const text=await item.blob.text(),block="\n\n"+"=".repeat(76)+"\nSOURCE: "+item.path+"\n"+"=".repeat(76)+"\n\n"+text;if(size+block.length>max&&current){parts.push(current);current="";size=0;}current+=block;size+=block.length;}if(current)parts.push(current);parts.forEach((body,i)=>addOutput("chatgpt-text-"+String(i+1).padStart(2,"0")+".txt",new Blob(["ULTIMATE FILE SUITE · CHATGPT TEXT BUNDLE\nFILES INCLUDED: "+items.length+"\n"+body],{type:"text/plain;charset=utf-8"}),items.length,"Readable text and code"));}
async function makeVideoPreviews(videos){let frames=[];for(const item of videos){try{const v=document.createElement("video");v.muted=true;v.preload="auto";v.playsInline=true;await new Promise((res,rej)=>{v.onloadedmetadata=res;v.onerror=rej;v.src=blobUrl(item);v.load();});const t=Math.min(.5,v.duration/2);await new Promise((res,rej)=>{v.onseeked=res;v.onerror=rej;v.currentTime=t;});const c=document.createElement("canvas"),scale=Math.min(1,500/Math.max(v.videoWidth,v.videoHeight));c.width=Math.round(v.videoWidth*scale);c.height=Math.round(v.videoHeight*scale);c.getContext("2d").drawImage(v,0,0,c.width,c.height);frames.push({name:item.name,canvas:c});v.pause();}catch(e){console.info("Video preview skipped for",item.name);}}if(!frames.length)return;const cols=2,pad=20,w=500,h=300,canvas=document.createElement("canvas");canvas.width=pad*2+cols*w;canvas.height=pad*2+Math.ceil(frames.length/cols)*(h+34);const ctx=canvas.getContext("2d");ctx.fillStyle="#eef1f6";ctx.fillRect(0,0,canvas.width,canvas.height);frames.forEach((x,i)=>{const px=pad+(i%cols)*w,py=pad+Math.floor(i/cols)*(h+34),k=Math.min(w/x.canvas.width,h/x.canvas.height);ctx.drawImage(x.canvas,px+(w-x.canvas.width*k)/2,py+(h-x.canvas.height*k)/2,x.canvas.width*k,x.canvas.height*k);ctx.fillStyle="#1d2a3d";ctx.font="12px system-ui";ctx.fillText(x.name,px,py+h+5,w-8);});addOutput("chatgpt-video-storyboard.png",await canvasBlob(canvas,"image/png"),frames.length,"Optional video frame preview; videos untouched");}
async function runPrep(){if(!state.files.length)return;const btn=$("runPrep");btn.disabled=true;state.outputs=[];$("prepProgress").style.width="2%";$("prepStatus").textContent="Analyzing your library…";try{const images=$("bundleImages").checked?state.files.filter(x=>category(x)==="image"):[],texts=$("bundleText").checked?state.files.filter(x=>category(x)==="code"):[],native=state.files.filter(x=>!images.includes(x)&&!texts.includes(x));if(images.length){$("prepStatus").textContent="Creating readable image sheets…";await makeContactSheets(images);$("prepProgress").style.width="35%";}if(texts.length){$("prepStatus").textContent="Combining text and code…";await makeTextBundle(texts);$("prepProgress").style.width="60%";}if($("videoFrames").checked){$("prepStatus").textContent="Creating optional video storyboards…";await makeVideoPreviews(state.files.filter(x=>category(x)==="media"&&videoExt.has(ext(x.name))));}$("prepProgress").style.width="75%";native.forEach(item=>addOutput(item.name,item.blob,1,"Original format preserved; not recompressed"));$("prepProgress").style.width="100%";renderPrepOutputs();$("prepStatus").textContent="Done. "+state.outputs.length+" output files are ready. No ZIP files were made.";toast("ChatGPT preparation finished.");}catch(e){$("prepStatus").textContent="Preparation stopped: "+e.message;renderPrepOutputs();}finally{btn.disabled=!state.files.length;}}

/* Image-to-3D local mesh workshop */
let image3dItem=null,image3dModel=null,image3dScene=null;
function refreshImage3DSource(){
 const sel=$("image3dSource");if(!sel)return;const keep=sel.value;
 sel.innerHTML='<option value="">Choose from library</option>';
 state.files.filter(x=>category(x)==="image").forEach(x=>{const o=document.createElement("option");o.value=x.id;o.textContent=x.name;sel.appendChild(o);});
 if(itemById(keep))sel.value=keep;
}
function setImage3DItem(item){
 if(!item||category(item)!=="image")return;
 image3dItem=item;$("image3dGenerate").disabled=false;
 $("image3dStatus").textContent="Ready: "+item.name;
 const url=blobUrl(item),im=new Image();im.onload=()=>{const w=+$("image3dWidth").value||100,h=Math.max(5,w*im.naturalHeight/im.naturalWidth);$("image3dHeight").value=h.toFixed(1);};im.src=url;
}
function image3DControls(){
 const mode=$("image3dMode").value,shape=$("image3dShape");
 $("image3dModeHelp").textContent=mode==="heightmap"?"Pixel brightness becomes raised and lowered surface detail.":mode==="extrude"?"Image opacity or background removal defines the extruded silhouette.":"Dark areas become thicker so light can pass through thin areas.";
 shape.disabled=mode!=="lithophane";
 if(mode!=="lithophane")shape.value="flat";
 $("image3dInvert").disabled=mode==="lithophane";
}
function image3DDispose(){
 if(image3dModel){image3dModel.renderer.dispose();image3dModel.controls.dispose();image3dModel.resizeObserver?.disconnect();image3dModel.geometry?.dispose();image3dModel.extraMeshes?.forEach(x=>x.geometry?.dispose());image3dModel=null;}
 const stage=$("image3dStage");if(stage){stage.innerHTML='<div class="image3d-placeholder">◇<span>Your printable model will appear here</span></div>';}
}
function image3DGeometry(mods,pixels,w,h,settings){
 const T=mods.THREE,maxSamples=settings.detail,ratio=Math.max(w,h),gw=Math.max(2,Math.round(maxSamples*w/ratio)),gh=Math.max(2,Math.round(maxSamples*h/ratio)),data=pixels.data;
 const bg=settings.bg,active=new Uint8Array(gw*gh),heights=new Float32Array(gw*gh),base=settings.base,relief=settings.relief;
 const pixelAt=(x,y)=>{const ix=Math.min(pixels.width-1,Math.floor((x+.5)*pixels.width/gw)),iy=Math.min(pixels.height-1,Math.floor((y+.5)*pixels.height/gh)),p=(iy*pixels.width+ix)*4;return [data[p],data[p+1],data[p+2],data[p+3]];};
 const smooth=settings.smooth;
 let lum=new Float32Array(gw*gh);
 for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const p=pixelAt(x,y);let l=(.2126*p[0]+.7152*p[1]+.0722*p[2])/255;if(settings.invert)l=1-l;l=Math.max(0,Math.min(1,(l-.5)*(settings.contrast)+.5));if(settings.depthCurve==="soft")l=Math.pow(l,Math.max(.25,settings.gamma*.75));else if(settings.depthCurve==="hard")l=Math.pow(l,Math.max(.25,settings.gamma*1.5));else l=Math.pow(l,settings.gamma);if(settings.variableDepth)l=settings.minDepth+l*Math.max(0,settings.maxDepth-settings.minDepth);lum[y*gw+x]=l;
  const dist=Math.sqrt((p[0]-bg[0])**2+(p[1]-bg[1])**2+(p[2]-bg[2])**2)/441.67;
  active[y*gw+x]=settings.mode==="extrude"?(settings.removeBg?(p[3]>12&&dist>settings.tolerance):p[3]>12):1;
 }
 if(smooth>0){const copy=lum.slice(),r=Math.max(1,Math.round(smooth));for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){let sum=0,n=0;for(let yy=Math.max(0,y-r);yy<=Math.min(gh-1,y+r);yy++)for(let xx=Math.max(0,x-r);xx<=Math.min(gw-1,x+r);xx++){sum+=copy[yy*gw+xx];n++;}lum[y*gw+x]=sum/n;}}
 const positions=[],indices=[];
 const idx=(x,y)=>y*(gw+1)+x;
 const zAt=(x,y)=>{const xx=Math.min(gw-1,Math.max(0,x)),yy=Math.min(gh-1,Math.max(0,y)),v=lum[yy*gw+xx],on=active[yy*gw+xx]===1;return settings.mode==="lithophane"?base+relief*(1-v):settings.mode==="extrude"?(on?base+relief*(settings.sameHeight?1:v):base):base+relief*v;};
 const outline=settings.baseType==="outline"&&settings.mode==="extrude";
 const cellOn=(x,y)=>!outline||active[y*gw+x]===1;
 const mapPoint=(x,y,z)=>{
  let X=(x/gw-.5)*w,Y=(.5-y/gh)*h,Z=z;
  if(settings.mode==="lithophane"&&settings.shape!=="flat"){
   const angle=(x/gw-.5)*(settings.shape==="cylinder"?Math.PI*1.7:settings.shape==="sphere"?Math.PI*.95:Math.PI*.85),radius=w/(settings.shape==="cylinder"?Math.PI*1.7:Math.PI*.85);
   if(settings.shape==="sphere"){const latitude=(.5-y/gh)*Math.PI*.8;X=Math.sin(angle)*Math.cos(latitude)*radius;Y=Math.sin(latitude)*radius;Z+=radius*(1-Math.cos(angle)*Math.cos(latitude));}else{X=Math.sin(angle)*radius;Z+=radius*(1-Math.cos(angle));}
  }
  if(settings.mirror)X=-X;return [X,Y,Z];
 };
 const pushTri=(a,b,c)=>{positions.push(...a,...b,...c);};
 const dx=w/gw,dy=h/gh;
 for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){
  if(!cellOn(x,y))continue;
  const x0=x*dx-w/2,x1=(x+1)*dx-w/2,y0=h/2-y*dy,y1=h/2-(y+1)*dy;
  const p00=mapPoint(x,y,zAt(x,y)),p10=mapPoint(x+1,y,zAt(x+1,y)),p01=mapPoint(x,y+1,zAt(x,y+1)),p11=mapPoint(x+1,y+1,zAt(x+1,y+1));
  pushTri(p00,p01,p10);pushTri(p10,p01,p11);
  const b00=mapPoint(x,y,0),b10=mapPoint(x+1,y,0),b01=mapPoint(x,y+1,0),b11=mapPoint(x+1,y+1,0);
  pushTri(b00,b10,b01);pushTri(b10,b11,b01);
  const wall=(a,b,c,d)=>{pushTri(a,b,c);pushTri(a,c,d);};
  const baseP=(xx,yy)=>mapPoint(xx,yy,base);
  const on=(xx,yy)=>xx>=0&&yy>=0&&xx<gw&&yy<gh&&active[yy*gw+xx]===1;
  if(y===0)wall(p00,p10,b10,b00);
  else if(!cellOn(x,y-1))wall(p00,p10,b10,b00);
  else if(settings.mode==="extrude"&&!outline&&on(x,y)&&!on(x,y-1))wall(p00,p10,baseP(x+1,y),baseP(x,y));
  if(x===gw-1)wall(p10,p11,b11,b10);
  else if(!cellOn(x+1,y))wall(p10,p11,b11,b10);
  else if(settings.mode==="extrude"&&!outline&&on(x,y)&&!on(x+1,y))wall(p10,p11,baseP(x+1,y+1),baseP(x+1,y));
  if(y===gh-1)wall(p11,p01,b01,b11);
  else if(!cellOn(x,y+1))wall(p11,p01,b01,b11);
  else if(settings.mode==="extrude"&&!outline&&on(x,y)&&!on(x,y+1))wall(p11,p01,baseP(x,y+1),baseP(x+1,y+1));
  if(x===0)wall(p01,p00,b00,b01);
  else if(!cellOn(x-1,y))wall(p01,p00,b00,b01);
  else if(settings.mode==="extrude"&&!outline&&on(x,y)&&!on(x-1,y))wall(p01,p00,baseP(x,y),baseP(x,y+1));
 }
 const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();return {geometry:geo,triangles:positions.length/9,grid:gw+" × "+gh};
}
async function generateImage3D(){
 if(!image3dItem)return;const btn=$("image3dGenerate");btn.disabled=true;$("image3dStatus").textContent="Building mesh locally…";
 try{
  const im=new Image();im.src=blobUrl(image3dItem);await im.decode();
  const unitScale=$("image3dUnits").value==="in"?25.4:1;
  const width=Math.max(5,Math.min(400,+$("image3dWidth").value||100))*unitScale;
  const height=Math.max(5,Math.min(400,+$("image3dHeight").value||100))*unitScale;
  const detail=+$("image3dDetail").value,scale=Math.min(1,detail/Math.max(im.naturalWidth,im.naturalHeight));
  const c=document.createElement("canvas");c.width=Math.max(2,Math.round(im.naturalWidth*scale));c.height=Math.max(2,Math.round(im.naturalHeight*scale));
  const ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(im,0,0,c.width,c.height);
  const hex=$("image3dBgColor").value.replace("#",""),bg=[parseInt(hex.slice(0,2),16),parseInt(hex.slice(2,4),16),parseInt(hex.slice(4,6),16)];
  const settings={detail:Math.min(384,Math.max(48,Math.round(detail*(1-(+$("image3dSimplify").value||0)/100)))),width:width,height:height,keyring:$("image3dKeyring").checked,base:Math.max(0,+$("image3dBase").value||0)*unitScale,relief:Math.max(.1,+$("image3dRelief").value||3)*unitScale,mode:$("image3dMode").value,shape:$("image3dShape").value,invert:$("image3dInvert").checked,contrast:+$("image3dContrast").value/100,smooth:+$("image3dSmooth").value,removeBg:$("image3dRemoveBg").checked,tolerance:+$("image3dTolerance").value/100,bg: bg.map(v=>v),baseType:$("image3dBaseType").value,sameHeight:$("image3dSameHeight").checked,depthCurve:$("image3dDepthCurve").value,gamma:Math.max(.25,Math.min(4,+$("image3dGamma").value||1)),variableDepth:$("image3dVariableDepth").checked,minDepth:Math.max(0,Math.min(100,+$("image3dMinDepth").value||0))/100,maxDepth:Math.max(0,Math.min(100,+$("image3dMaxDepth").value||100))/100,mirror:$("image3dMirror").checked};
  const result=image3DGeometry(await getThree(),ctx.getImageData(0,0,c.width,c.height),width,height,settings);
  image3DDispose();
  const mods=await getThree(),T=mods.THREE,stage=$("image3dStage"),scene=new T.Scene();scene.background=new T.Color(0x111111);
  const camera=new T.PerspectiveCamera(42,Math.max(1,stage.clientWidth)/Math.max(1,stage.clientHeight),.01,5000);camera.position.set(width*1.25,height*.9,Math.max(width,height)*1.8);
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(stage.clientWidth,stage.clientHeight);stage.innerHTML="";stage.appendChild(renderer.domElement);
  scene.add(new T.HemisphereLight(0xffffff,0x555555,2));const light=new T.DirectionalLight(0xffffff,2);light.position.set(width,height,Math.max(width,height));scene.add(light);
  const mesh=new T.Mesh(result.geometry,new T.MeshStandardMaterial({color:0xb9b9b9,metalness:.12,roughness:.62,side:T.DoubleSide}));scene.add(mesh);
  const extraMeshes=[];
  if(settings.keyring){
   const mat=new T.MeshStandardMaterial({color:0xb9b9b9,metalness:.12,roughness:.62});
   const ring=new T.Mesh(new T.TorusGeometry(3.2,.85,10,32),mat);
   ring.position.set(-width*.34,height*.5+4.2,settings.base+settings.relief*.5);scene.add(ring);extraMeshes.push(ring);
   const tab=new T.Mesh(new T.BoxGeometry(7,5,1.8),mat.clone());
   tab.position.set(-width*.34,height*.5+1.6,settings.base+settings.relief*.5);scene.add(tab);extraMeshes.push(tab);
  }
  const controls=new mods.OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.target.set(0,0,settings.relief/2);
  const max=Math.max(width,height);camera.position.set(max*1.25,max*.9,max*1.8);
  const resize=()=>{if(!stage.isConnected)return;camera.aspect=Math.max(1,stage.clientWidth)/Math.max(1,stage.clientHeight);camera.updateProjectionMatrix();renderer.setSize(stage.clientWidth,stage.clientHeight);};
  const observer=new ResizeObserver(resize);observer.observe(stage);image3dModel={geometry:result.geometry,mesh,extraMeshes,renderer,scene,camera,controls,resizeObserver:observer,settings};
  const animate=()=>{if(image3dModel?.mesh!==mesh||!stage.isConnected)return;controls.update();renderer.render(scene,camera);requestAnimationFrame(animate);};animate();
  $("image3dStats").textContent=result.grid+" · "+result.triangles.toLocaleString()+" triangles";
  $("image3dStatus").textContent="Model generated. Inspect it, then export STL.";
  $("image3dDownload").disabled=false;
 }catch(e){$("image3dStatus").textContent="Could not generate model: "+e.message;toast("Image-to-3D generation failed.");}
 finally{btn.disabled=!image3dItem;}
}
async function downloadImage3D(){
 if(!image3dModel)return;const format=$("image3dExportFormat").value,mods=threeMods,base=(image3dItem?.name||"image").replace(/\.[^.]+$/,"");let blob,name;
 if(format==="stl"){const data=new mods.STLExporter().parse(image3dModel.scene,{binary:$("image3dFormat").value==="binary"});blob=new Blob([data],{type:"model/stl"});name=base+"-relief.stl";}
 else if(format==="obj"){const data=new mods.OBJExporter().parse(image3dModel.scene);blob=new Blob([data],{type:"text/plain;charset=utf-8"});name=base+"-relief.obj";}
 else {const data=await new Promise((resolve,reject)=>new mods.GLTFExporter().parse(image3dModel.scene,resolve,reject,{binary:true}));blob=new Blob([data],{type:"model/gltf-binary"});name=base+"-relief.glb";}
 addBlob(name,blob,true);toast(format.toUpperCase()+" added to your library.");
}
function initImageTo3D(){
 if(!$("image3dPicker"))return;
 $("image3dPicker").addEventListener("change",e=>{if(e.target.files?.length){addFiles(e.target.files);showView("3dstudio");refreshImage3DSource();const item=state.files.find(x=>x.file===e.target.files[0])||state.files[state.files.length-1];setImage3DItem(item);$("image3dSource").value=item.id;}e.target.value="";});
 $("image3dSource").addEventListener("change",e=>setImage3DItem(itemById(e.target.value)));
 $("image3dMode").addEventListener("change",image3DControls);
 $("image3dGenerate").onclick=generateImage3D;$("image3dDownload").onclick=downloadImage3D;
 ["image3dContrast","image3dSmooth","image3dTolerance"].forEach(id=>$(id).addEventListener("input",()=>{$(id+"Value").textContent=$(id).value;}));
 image3DControls();refreshImage3DSource();
 $("image3dWidth").addEventListener("change",()=>{if(!$("image3dLock").checked||!image3dItem)return;const im=new Image();im.onload=()=>{$("image3dHeight").value=(+$("image3dWidth").value*im.naturalHeight/im.naturalWidth).toFixed(1);};im.src=blobUrl(image3dItem);});
 $("image3dHeight").addEventListener("change",()=>{if(!$("image3dLock").checked||!image3dItem)return;const im=new Image();im.onload=()=>{$("image3dWidth").value=(+$("image3dHeight").value*im.naturalWidth/im.naturalHeight).toFixed(1);};im.src=blobUrl(image3dItem);});
}
function initFoldableLayout(){
 const update=()=>{
  const posture=navigator.devicePosture?.type||"unknown";
  document.documentElement.dataset.posture=posture;
  const segments=window.viewport?.segments;
  document.documentElement.dataset.segmentCount=segments?.length||1;
  document.documentElement.dataset.segmentLayout=segments?.length===2?(segments[0].x!==segments[1].x?"horizontal":"vertical"):"single";
 };
 update();window.addEventListener("resize",update);window.visualViewport?.addEventListener("resize",update);
 navigator.devicePosture?.addEventListener?.("change",update);
 window.viewport?.addEventListener?.("segmentschange",update);
}

function initialize(){document.querySelectorAll(".nav-tab").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));$("filePicker").addEventListener("change",e=>{addFiles(e.target.files);e.target.value="";});$("folderPicker").addEventListener("change",e=>{addFiles(e.target.files);e.target.value="";});$("folderButton").addEventListener("click",e=>{e.preventDefault();e.stopPropagation();$("folderPicker").click();});$("dropzone").addEventListener("dragover",e=>{e.preventDefault();$("dropzone").classList.add("over");});$("dropzone").addEventListener("dragleave",()=> $("dropzone").classList.remove("over"));$("dropzone").addEventListener("drop",e=>{e.preventDefault();$("dropzone").classList.remove("over");addFiles(e.dataTransfer.files);});$("searchFiles").addEventListener("input",renderLibrary);$("typeFilter").addEventListener("change",renderLibrary);$("downloadCurrent").onclick=()=>{const item=currentItem();if(item&&state.editorItemId===item.id)saveTextEditor(item);downloadItem(item);};$("clearLibrary").onclick=clearLibrary;$("removeCurrent").onclick=()=>{if(state.selectedId)removeItem(state.selectedId);};$("convertSource").addEventListener("change",()=>{state.convertId=$("convertSource").value;updateConverter();});$("convertTarget").addEventListener("change",updateConversionDescription);$("convertButton").onclick=convertSelected;$("modelConvertJump").onclick=jumpTo3DConversion;$("studioOpenModel").onclick=()=>{const item=itemById($("studioModelSource").value);if(item&&category(item)==="model")selectFile(item.id);};$("studioModelSource").addEventListener("change",()=>{$("studioOpenModel").disabled=!$("studioModelSource").value;});$("aiLoadModel").onclick=()=>loadLocalAI().catch(()=>{});$("aiUnloadModel").onclick=unloadLocalAI;$("aiSource").addEventListener("change",updateAIControls);$("aiPreset").addEventListener("change",()=>{const prompts={summary:"Summarize this file, explain its purpose, and list useful next steps.",filename:"Suggest three concise, descriptive filenames for this file and explain which one is clearest.",actions:"Extract the actionable tasks, deadlines and dependencies. Do not invent missing details.",code:"Review this code for likely bugs, confusing sections and practical improvements. Explain findings without changing the file.",custom:""};$("aiInstruction").value=prompts[$("aiPreset").value]??"";});$("aiRun").onclick=runLocalAI;$("runPrep").onclick=runPrep;$("chatgptPlan").addEventListener("change",()=>{updatePrepCount();renderPrepOutputs();});$("clearOutputs").onclick=()=>{state.outputs=[];renderPrepOutputs();};$("appearance").addEventListener("change",applyAppearance);$("themeButton").onclick=()=>{const light=!document.body.classList.contains("light");document.body.classList.toggle("light",light);$("appearance").value=light?"light":"dark";localStorage.setItem("ufs-theme",light?"light":"dark");};$("editorSize").addEventListener("change",()=>{localStorage.setItem("ufs-editor-size",$("editorSize").value);if(state.editor)state.editor.getWrapperElement().style.fontSize=$("editorSize").value+"px";});$("editorLineNumbers").addEventListener("change",()=>{localStorage.setItem("ufs-line-numbers",String($("editorLineNumbers").checked));if(state.editor)state.editor.setOption("lineNumbers",$("editorLineNumbers").checked);});$("editorWordWrap").addEventListener("change",()=>{localStorage.setItem("ufs-word-wrap",String($("editorWordWrap").checked));if(state.editor)state.editor.setOption("lineWrapping",$("editorWordWrap").checked);});$("sortFiles").addEventListener("change",()=>{localStorage.setItem("ufs-sort", $("sortFiles").value);renderLibrary();});$("defaultImageFormat").addEventListener("change",()=>{localStorage.setItem("ufs-image-format",$("defaultImageFormat").value);});$("reduceMotion").addEventListener("change",()=>{document.body.classList.toggle("reduce-motion",$("reduceMotion").checked);localStorage.setItem("ufs-reduce-motion",String($("reduceMotion").checked));});$("confirmClear").addEventListener("change",()=>localStorage.setItem("ufs-confirm",String($("confirmClear").checked)));const persistPref=localStorage.getItem("ufs-persist-library");$("persistLibrary").checked=persistPref==="true";state.persistEnabled=$("persistLibrary").checked;$("persistLibrary").addEventListener("change",async()=>{state.persistEnabled=$("persistLibrary").checked;localStorage.setItem("ufs-persist-library",String(state.persistEnabled));if(state.persistEnabled){$("libraryStatus").textContent="Saving library on this device…";for(const item of state.files)await persistItem(item);if(state.persistEnabled)$("libraryStatus").textContent="Saved on this device";}else{await clearPersistedLibrary();$("libraryStatus").textContent="Device library saving is off";}});document.addEventListener("keydown",e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="o"){e.preventDefault();$("filePicker").click();}});const saved=localStorage.getItem("ufs-theme");if(saved){$("appearance").value=saved;applyAppearance();}const sizePref=localStorage.getItem("ufs-editor-size");if(sizePref)$("editorSize").value=sizePref;const linePref=localStorage.getItem("ufs-line-numbers");if(linePref!==null)$("editorLineNumbers").checked=linePref==="true";const wrapPref=localStorage.getItem("ufs-word-wrap");if(wrapPref!==null)$("editorWordWrap").checked=wrapPref==="true";const sortPref=localStorage.getItem("ufs-sort");if(sortPref)$("sortFiles").value=sortPref;const imgPref=localStorage.getItem("ufs-image-format");if(imgPref)$("defaultImageFormat").value=imgPref;const motionPref=localStorage.getItem("ufs-reduce-motion");if(motionPref!==null){$("reduceMotion").checked=motionPref==="true";document.body.classList.toggle("reduce-motion",$("reduceMotion").checked);}const confirmPref=localStorage.getItem("ufs-confirm");if(confirmPref!==null)$("confirmClear").checked=confirmPref==="true";updatePrepCount();renderLibrary();updateConverter();refreshStudioModels();refreshAISources();updateModelConvertNudge();initImageTo3D();initFoldableLayout();if(state.persistEnabled)restorePersistedLibrary();}
function applyAppearance(){const v=$("appearance").value;document.body.classList.toggle("light",v==="light"||(v==="system"&&window.matchMedia("(prefers-color-scheme: light)").matches));localStorage.setItem("ufs-theme",v);}
initialize();
})();