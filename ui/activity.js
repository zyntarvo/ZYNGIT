// Keep history independent of whether the optional notification agent is installed.
let activityChain = Promise.resolve();
function activityRequest(request) {
  const task = activityChain.then(() => call("activity", {request}));
  activityChain = task.catch(() => {});
  return task;
}
function historyError(s) {
  if (!s.errors.includes("history")) {
    s.errors.push("history");
    msg(errorText("history"));
  }
}
async function loadHistory(s, initial = false, restoring = false) {
  if ((!restoring && s.loadingHistory) || (!initial && !s.more)) return;
  s.loadingHistory = true;
  const generation = s.historyGeneration;
  try {
    const page = await activityRequest({action:"load",accounts:[s.id],before:initial?null:s.more});
    if (generation !== s.historyGeneration || sessions.get(s.login)!==s || !page) return;
    if (initial) {
      s.cutoff = page.cutoff || 0;
      s.archived = !!page.archived;
      if (!restoring && !s.previous && page.checkpoint) restoreCursor(s,page.checkpoint);
      // A 0.5.0 agent cursor has IDs but no saved descriptions. Rebuild silently once.
      s.importKnown = !restoring && !!s.previous && !page.checkpoint && !s.cutoff;
    }
    s.more=page.next;
    for(const row of page.rows) {
      if (!Object.hasOwn(events,row.type) || s.feedIds.has(row.id)) continue;
      s.feedIds.add(row.id);
      s.feed.push({...row,user:s.login});
    }
  } catch { historyError(s); }
  finally {if (generation === s.historyGeneration) s.loadingHistory=false;}
}
async function saveHistory(s, withCheckpoint=false) {
  clearTimeout(s.feedTimer);
  if (sessions.get(s.login)!==s || (!s.unsaved.length && !withCheckpoint)) return;
  const rows=s.unsaved.splice(0);
  const generation=s.historyGeneration;
  try {
    await activityRequest({action:"save",accounts:[s.id],rows,checkpoint:withCheckpoint?snapshotOf(s):null});
  } catch {
    if (s.historyGeneration===generation) s.unsaved.unshift(...rows);
    historyError(s);
    return false;
  }
}
function rememberActivity(s,e) {
  if(s.feedIds.has(e.id) || e.time<=s.cutoff) return false;
  s.feedIds.add(e.id);
  s.feed.push(e);
  const {id,type,repo,body,number,time}=e;
  s.unsaved.push({id,type,repo,body,number,time});
  if(s.unsaved.length===1)s.feedTimer=setTimeout(()=>saveHistory(s),150);
  return true;
}
function nextHistorySession() {
  return [...sessions.values()].filter(s=>s.more).sort((a,b)=>b.more[0]-a.more[0])[0];
}
async function fetchOlder() {
  const s=nextHistorySession();
  if(!s || s.loadingHistory) return;
  const previous=s.more;
  await loadHistory(s);
  if(previous!==s.more) renderFeed();
}
let historyBusy=false;
function hasArchive() {
  return [...sessions.values()].some(s=>s.archived);
}
function historyButtons(visible) {
  const button=(cls,label,enabled,restore)=>`<button class="${cls}" ${enabled && !historyBusy ? act(()=>changeHistory(restore)):"disabled"}>${label}</button>`;
  return button("restoreFeed",T("Вернуть","Restore"),hasArchive(),true)+
    button("clearFeed",T("Очистить","Clear"),visible,false);
}
async function changeHistory(restore) {
  if(historyBusy) return;
  const list=[...sessions.values()];
  if(!list.length || (restore && !hasArchive())) return;
  if (!restore && !confirm(T(
    "Скрыть все события подключённых аккаунтов на этом ПК? Их можно будет вернуть кнопкой «Вернуть». Новые события продолжат поступать.",
    "Hide activity for all connected accounts on this PC? Restore brings it back. New events will still appear."
  ))) return;
  historyBusy=true;
  try {
    // Persist the last pending batch before advancing the visibility boundary.
    const saved=await Promise.all(list.map(s=>saveHistory(s)));
    if(saved.includes(false)) return;
    const result=await activityRequest({action:restore?"restore":"clear",accounts:list.map(s=>s.id)});
    if(restore ? result!==true : !Number.isFinite(result)) throw "history";
    const reload=[];
    for(const s of list) {
      if(sessions.get(s.login)!==s) continue;
      ++s.historyGeneration;
      s.loadingHistory=false;
      s.cutoff=restore ? 0 : result;
      s.importKnown=false;
      s.more=null;
      if(restore) {
        // Merge the first page with events received since Clear. Keep polling state intact.
        reload.push(loadHistory(s,true,true));
      } else {
        s.archived ||= s.feed.some(e=>e.time<=result);
        s.feed=s.feed.filter(e=>e.time>result);
        s.feedIds=new Set(s.feed.map(e=>e.id));
        s.unsaved=s.unsaved.filter(e=>e.time>result);
      }
    }
    await Promise.all(reload);
  } finally {
    historyBusy=false;
    renderFeed();
  }
}

function emptyActivity() {
  const paths=[
    "M92 3 V300",
    "M92 22 V42 C92 78 39 60 39 100 V112 C39 146 92 127 92 163",
    "M92 108 C92 82 145 90 145 60 V15",
    "M92 180 C92 213 145 190 145 233 V280",
    "M39 294 V250 C39 212 92 238 92 197"
  ];
  const nodes=[[92,43],[39,108],[145,60],[145,233],[39,254],[92,263]];
  return `<div class="quietFeed" role="status">
  <svg class="quietGraph" aria-hidden="true" viewBox="0 0 184 306" fill="none">
    <defs>
      <linearGradient id="qRail" x1="0" y1="0" x2="0" y2="306" gradientUnits="userSpaceOnUse">
        <stop stop-color="#78d7ff" stop-opacity="0"/><stop offset=".32" stop-color="#559fef"/>
        <stop offset=".69" stop-color="#9587ff"/><stop offset="1" stop-color="#977dff" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="qTile" x2=".8" y2="1"><stop stop-color="#284376"/><stop offset="1" stop-color="#1c1b3c"/></linearGradient>
      <radialGradient id="qLight"><stop stop-color="#627aff" stop-opacity=".35"/><stop offset="1" stop-color="#627aff" stop-opacity="0"/></radialGradient>
    </defs>
    <circle cx="92" cy="154" r="91" fill="url(#qLight)"/>
    ${paths.map((d,i)=>`<path d="${d}" stroke="url(#qRail)" stroke-width="1.4" opacity=".55"/>
      <path d="${d}" class="qPulse" pathLength="100" stroke="${i%2?"#87e6ff":"#b7a3ff"}" stroke-width="2.2" stroke-linecap="round" style="animation-delay:-${i*1.28}s"/>`).join("")}
    ${nodes.map(([x,y],i)=>`<g transform="translate(${x} ${y})"><circle r="5.5" fill="#171e32" stroke="${i<3?"#6299ce":"#8d7bc9"}"/><circle r="2.3" class="qPoint" style="animation-delay:-${i*.72}s" fill="#d2eeff"/></g>`).join("")}
    <g transform="translate(92 154)">
      <circle class="qEcho" r="38" stroke="#778dff"/>
      <circle class="qEcho" r="38" stroke="#94cfff" style="animation-delay:-2s"/>
      <rect x="-29" y="-29" width="58" height="58" rx="16" transform="rotate(45)" fill="url(#qTile)" stroke="#839bfe"/>
      <g stroke="#e1edff" stroke-width="2.7" stroke-linecap="round">
        <path d="M-9 -13V6M-9 4C-9 -5 9 4 9 -8"/>
        <circle cx="-9" cy="11" r="4.5"/><circle cx="9" cy="-12" r="4.5"/>
      </g>
    </g>
  </svg>
  <strong>${hasArchive()?T("Лента очищена","Feed cleared"):T("Пока тихо","All quiet")}</strong>
  <span>${T("Новые события появятся здесь.","New activity will appear here.")}</span>
  </div>`;
}
