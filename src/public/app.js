const $=id=>document.getElementById(id);
let scopes=[],sessionInfo=null;
async function api(url,options={}){const response=await fetch(url,{credentials:"same-origin",...options});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||data.message||`Request failed (${response.status})`);return data;}
function esc(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function renderScopes(){const groups={};for(const scope of scopes)(groups[scope.group]||=[]).push(scope);
$("scopeGroups").innerHTML=Object.entries(groups).map(([group,items])=>`<div class="scope-group"><div class="group-title">${esc(group)}</div>${items.map(s=>`<label class="scope"><input type="checkbox" value="${esc(s.name)}"><span class="scope-info"><span class="scope-name">${esc(s.name)}</span><span class="scope-desc">${esc(s.description)}</span></span></label>`).join("")}</div>`).join("");
document.querySelectorAll(".scope input").forEach(input=>input.addEventListener("change",updateCount));updateCount();}
function selected(){return [...document.querySelectorAll(".scope input:checked")].map(x=>x.value);}
function updateCount(){$("selectedCount").textContent=selected().length;}
function notice(message){$("notice").textContent=message;$("notice").classList.remove("hidden");}
function resultCard(scope,payload){return `<article class="result"><div class="result-top"><b><code>${esc(scope)}</code></b><small>${payload.ok?"TEST COMPLETE":"TEST FAILED"}</small></div><pre>${esc(JSON.stringify(payload,null,2))}</pre></article>`;}
async function refreshSession(){try{sessionInfo=await api("/api/session");}catch{sessionInfo={connected:false};}
const pill=$("connectionPill"),profile=$("profile");
if(!sessionInfo.connected){pill.textContent="Not connected";pill.classList.remove("connected");profile.className="profile empty";profile.innerHTML='<div class="profile-mark">◎</div><div><b>No Discord account connected</b><p>Choose scopes above and authorize to begin testing.</p></div>';$("granted").innerHTML="";$("logout").classList.add("hidden");return;}
pill.textContent="Connected";pill.classList.add("connected");profile.className="profile";
profile.innerHTML=`${sessionInfo.user.avatar?`<img src="${esc(sessionInfo.user.avatar)}" alt="">`:'<div class="profile-mark">D</div>'}<div><b>${esc(sessionInfo.user.username)}</b><p>Discord user ID: ${esc(sessionInfo.user.id)}</p></div>`;
$("granted").innerHTML=sessionInfo.grantedScopes.map(s=>`<span class="tag">${esc(s)}</span>`).join("");$("logout").classList.remove("hidden");}
async function runTests(){if(!sessionInfo?.connected)return notice("Authorize your Discord account first.");const granted=sessionInfo.grantedScopes||[],chosen=selected().filter(s=>granted.includes(s));if(!chosen.length)return notice("Select at least one scope that was granted to the current session.");$("testResults").innerHTML="";
for(const scope of chosen){try{const payload=await api(`/api/test/${encodeURIComponent(scope)}`,{method:"POST"});$("testResults").insertAdjacentHTML("beforeend",resultCard(scope,payload));}catch(error){$("testResults").insertAdjacentHTML("beforeend",resultCard(scope,{ok:false,error:error.message}));}}}
$("authorizeAll").addEventListener("click",()=>{const chosen=selected();if(!chosen.length)return notice("Select at least one scope.");window.location.href=`/oauth/authorize?scopes=${encodeURIComponent(chosen.join(" "))}`;});
$("selectAll").addEventListener("click",()=>{document.querySelectorAll(".scope input").forEach(x=>x.checked=true);updateCount();});
$("clearAll").addEventListener("click",()=>{document.querySelectorAll(".scope input").forEach(x=>x.checked=false);updateCount();});
$("logout").addEventListener("click",async()=>{await fetch("/api/logout",{method:"POST"});$("testResults").innerHTML="";await refreshSession();});
(async()=>{const params=new URLSearchParams(location.search);if(params.has("oauth_error"))notice(`Discord authorization error: ${params.get("oauth_error")}`);
try{const data=await api("/api/scopes");scopes=data.scopes;renderScopes();await refreshSession();}catch(error){notice(error.message);}if(sessionInfo?.connected)runTests();})();
