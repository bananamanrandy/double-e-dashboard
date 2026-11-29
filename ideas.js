/* Ideas Parking Lot. Ideas live in ideas.enc.json in the site repo, encrypted with the same key that unlocks
   the dashboard (AES-GCM). Saving goes through the GitHub contents API with a token that only works on this
   one repo; the token itself is stored encrypted in sync.enc.json. Anything typed before it syncs is kept in an
   encrypted queue on the device and sent on the next try. */
(function(G){
"use strict";
const REPO="bananamanrandy/double-e-dashboard", API="https://api.github.com/repos/"+REPO+"/contents/";
const FILE="ideas.enc.json", SYNCFILE="sync.enc.json", PENDING="dee_ideas_pending", CACHE="dee_ideas_cache", ITER=600000;
const b64e=u=>{let s="";const a=new Uint8Array(u);for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s)};
const b64d=b=>Uint8Array.from(atob(b.replace(/\s/g,"")),c=>c.charCodeAt(0));
const unhex=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16));
const S={key:null,salt:null,token:null,ls:null};
function ls(){return S.ls||G.localStorage}
async function aes(keyHex){return crypto.subtle.importKey("raw",unhex(keyHex),"AES-GCM",false,["encrypt","decrypt"])}
async function enc(obj){const iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},await aes(S.key),new TextEncoder().encode(JSON.stringify(obj)));
  return {v:1,kdf:"PBKDF2-SHA256",iter:ITER,salt:S.salt,iv:b64e(iv),ct:b64e(ct)}}
async function dec(p){const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64d(p.iv)},await aes(S.key),b64d(p.ct));
  return JSON.parse(new TextDecoder().decode(pt))}
function hdr(tok){const h={"Accept":"application/vnd.github+json"};const t=tok||S.token;if(t)h.Authorization="Bearer "+t;return h}
async function getFile(name,tok){
  const r=await fetch(API+name+"?ref=main&t="+Date.now(),{headers:hdr(tok),cache:"no-store"});
  if(r.status===404)return {sha:null,data:null};
  if(!r.ok)throw new Error("read "+r.status);
  const j=await r.json();return {sha:j.sha,data:JSON.parse(new TextDecoder().decode(b64d(j.content)))}}
async function putFile(name,obj,sha,msg,tok){
  const body={message:msg,branch:"main",content:b64e(new TextEncoder().encode(JSON.stringify(obj)))};if(sha)body.sha=sha;
  const r=await fetch(API+name,{method:"PUT",headers:Object.assign(hdr(tok),{"Content-Type":"application/json"}),body:JSON.stringify(body)});
  if(r.status===409||r.status===422)return {conflict:true};
  if(!r.ok)throw new Error("save "+r.status);
  return {conflict:false,sha:(await r.json()).content.sha}}
/* merge two lists by id, newest edit wins; drop deleted items older than 30 days */
function merge(a,b){const m=new Map();for(const x of [...(a||[]),...(b||[])]){const o=m.get(x.id);if(!o||(x.updated||"")>(o.updated||""))m.set(x.id,x)}
  const cut=new Date(Date.now()-30*864e5).toISOString();
  return [...m.values()].filter(x=>!(x.deleted&&x.updated<cut)).sort((x,y)=>y.created.localeCompare(x.created))}
async function loadLocal(name){const v=ls().getItem(name);if(!v)return [];try{return (await dec(JSON.parse(v))).ideas||[]}catch(e){return []}}
async function saveLocal(name,list){if(!list.length){ls().removeItem(name);return}ls().setItem(name,JSON.stringify(await enc({ideas:list})))}
async function loadToken(){if(S.token)return S.token;try{const f=await getFile(SYNCFILE);if(f.data)S.token=(await dec(f.data)).token||null}catch(e){}return S.token}
/* one sync pass: read remote, fold in the device queue, write back if anything is new. returns {list,synced,error} */
async function sync(by){
  let pending=await loadLocal(PENDING),list=await loadLocal(CACHE),err=null,synced=!pending.length;
  for(let i=0;i<4;i++){
    let f;try{f=await getFile(FILE)}catch(e){err="Could not reach GitHub ("+e.message+").";break}
    const remote=f.data?((await dec(f.data)).ideas||[]):[];
    list=merge(remote,pending);
    const rmap=new Map(remote.map(x=>[x.id,x.updated]));
    const fresh=pending.filter(x=>rmap.get(x.id)!==x.updated&&!(rmap.get(x.id)>x.updated));
    if(!fresh.length){pending=[];synced=true;break}
    if(!(await loadToken())){err="nosync";break}
    let r;try{r=await putFile(FILE,await enc({ideas:list,saved:new Date().toISOString(),by:by||"Josh"}),f.sha,"Idea update "+new Date().toISOString())}
    catch(e){err="Could not save to GitHub ("+e.message+").";break}
    if(!r.conflict){pending=[];synced=true;break}
  }
  await saveLocal(PENDING,pending);await saveLocal(CACHE,list.length?list:[]);
  return {list,synced,error:err,pending:pending.length}}
async function queue(item){const p=await loadLocal(PENDING);await saveLocal(PENDING,merge(p,[item]));
  const c=await loadLocal(CACHE);await saveLocal(CACHE,merge(c,[item]))}
function newIdea(text,by){const t=new Date().toISOString();
  return {id:t.replace(/\D/g,"").slice(0,14)+"-"+Math.random().toString(36).slice(2,8),text:String(text).trim(),created:t,updated:t,done:false,deleted:false,by:by||"Josh"}}
async function connect(tok){
  tok=String(tok||"").trim();if(!tok)throw new Error("Paste the code first.");
  const r=await fetch("https://api.github.com/repos/"+REPO,{headers:hdr(tok)});
  if(!r.ok)throw new Error("GitHub did not accept that code ("+r.status+").");
  const j=await r.json();if(!(j.permissions&&j.permissions.push))throw new Error("That code can't save to the dashboard. It needs Contents: Read and write.");
  const f=await getFile(SYNCFILE,tok);
  const w=await putFile(SYNCFILE,await enc({token:tok,added:new Date().toISOString()}),f.sha,"Turn on idea syncing",tok);
  if(w.conflict)throw new Error("Try again in a moment.");
  S.token=tok;return true}
const core={S,merge,sync,queue,newIdea,connect,loadToken,enc,dec,getFile,putFile,
  init(keyHex,saltB64){S.key=keyHex;S.salt=saltB64}};
G.DEE_IDEAS=core;

/* ---------- page tab ---------- */
if(typeof document==="undefined")return;
const st=document.createElement("style");
st.textContent=`#idea-box{width:100%;min-height:110px;font:18px/1.4 inherit;font-family:inherit;padding:12px;border:2px solid var(--acc);border-radius:10px;resize:vertical}
#idea-add{width:100%;margin:8px 0 4px;font:inherit;font-size:18px;font-weight:700;padding:14px;border:0;border-radius:10px;background:var(--brand);color:#fff}
.idea{display:flex;gap:10px;align-items:flex-start}.idea .tx{flex:1;white-space:pre-wrap;word-wrap:break-word;font-size:16px}
.idea .when{display:block;color:var(--mut);font-size:12px;margin-top:4px}.idea.done .tx{text-decoration:line-through;color:var(--mut)}
.idea button{font:inherit;font-size:13px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:#fff;min-width:64px}
.idea .acts{display:flex;flex-direction:column;gap:6px}#idea-st{font-size:13px;color:var(--mut);min-height:18px}
#idea-sync input{width:100%;font:inherit;padding:10px;border:1px solid var(--line);border-radius:8px;margin:6px 0}`;
document.head.appendChild(st);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const when=iso=>new Date(iso).toLocaleString("en-US",{timeZone:"America/Chicago",weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})+" CT";
let LIST=[],SHOWDONE=false,busy=null;
function render(){const box=document.getElementById("idea-list");if(!box)return;
  const live=LIST.filter(x=>!x.deleted),open=live.filter(x=>!x.done),done=live.filter(x=>x.done);
  const rows=SHOWDONE?live:open;
  box.innerHTML=(rows.map(x=>`<div class="card idea ${x.done?"done":""}" data-id="${esc(x.id)}"><div class="tx">${esc(x.text)}<span class="when">${when(x.created)}${x.by&&x.by!=="Josh"?" · added by "+esc(x.by):""}</span></div><div class="acts"><button data-a="done">${x.done?"Undo":"Done"}</button><button data-a="del">Delete</button></div></div>`).join("")||`<div class="card">No ideas yet. Type one above.</div>`)+
    (done.length?`<div class="cnt"><a href="#" id="idea-tg">${SHOWDONE?"Hide":"Show"} ${done.length} done</a></div>`:"");
  box.querySelectorAll("button").forEach(b=>b.onclick=()=>act(b.closest(".idea").dataset.id,b.dataset.a));
  const tg=document.getElementById("idea-tg");if(tg)tg.onclick=e=>{e.preventDefault();SHOWDONE=!SHOWDONE;render()};
  document.getElementById("idea-cnt").textContent=open.length+" open"+(done.length?", "+done.length+" done":"")}
function status(r){const el=document.getElementById("idea-st"),sy=document.getElementById("idea-sync");if(!el)return;
  if(r.error==="nosync"){el.textContent="Saved on this device only. Turn on syncing below so it shows on your other devices.";sy.classList.remove("hide")}
  else if(r.error){el.textContent=r.error+" Your ideas are saved on this device and will go up on the next try.";}
  else {el.textContent="All ideas saved and synced.";sy.classList.add("hide")}}
async function run(){if(busy)return busy;busy=(async()=>{try{const r=await core.sync("Josh");LIST=r.list;render();status(r)}finally{busy=null}})();return busy}
async function act(id,a){const x=LIST.find(i=>i.id===id);if(!x)return;
  if(a==="del"&&!confirm("Delete this idea?"))return;
  const y=Object.assign({},x,{updated:new Date().toISOString()});if(a==="done")y.done=!x.done;else y.deleted=true;
  await core.queue(y);LIST=core.merge(LIST,[y]);render();run()}
async function add(){const ta=document.getElementById("idea-box"),t=ta.value.trim();if(!t)return;
  const it=core.newIdea(t,"Josh");await core.queue(it);ta.value="";LIST=core.merge(LIST,[it]);render();
  document.getElementById("idea-st").textContent="Saving...";await run();ta.focus()}
G.tabIdeas=function(m){
  m.innerHTML=`<h2>Ideas Parking Lot</h2><div class="card"><textarea id="idea-box" placeholder="Type an idea..." enterkeyhint="done"></textarea>
<button id="idea-add">Add idea</button><div id="idea-st"></div><div class="cnt">Enter saves. Shift+Enter starts a new line.</div></div>
<div id="idea-sync" class="card hide"><b>Turn on syncing</b><div class="kv">Paste the GitHub access code for the dashboard. You only do this once, on one device.</div>
<input id="idea-tok" type="password" autocomplete="off" placeholder="github_pat_..."><button id="idea-tokb" style="font:inherit;padding:10px 14px;border:0;border-radius:8px;background:var(--brand);color:#fff">Turn on</button><div id="idea-tokm" class="kv"></div></div>
<div class="cnt" id="idea-cnt"></div><div id="idea-list"></div>`;
  const ta=document.getElementById("idea-box");
  ta.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();add()}});
  document.getElementById("idea-add").onclick=add;
  document.getElementById("idea-tokb").onclick=async()=>{const mm=document.getElementById("idea-tokm");mm.textContent="Checking...";
    try{await core.connect(document.getElementById("idea-tok").value);document.getElementById("idea-tok").value="";mm.textContent="Syncing is on.";await run()}catch(e){mm.textContent=e.message}};
  render();run()};
G.addEventListener&&G.addEventListener("online",()=>{if(document.getElementById("idea-list"))run();else core.sync("Josh").catch(()=>{})});
})(typeof window!=="undefined"?window:globalThis);
