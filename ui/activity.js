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
async function loadHistory(s, initial = false) {
  if (s.loadingHistory || (!initial && !s.more)) return;
  s.loadingHistory = true;
  const generation = s.historyGeneration;
  try {
    const page = await activityRequest({action:"load",accounts:[s.id],before:initial?null:s.more});
    if (generation !== s.historyGeneration || sessions.get(s.login)!==s || !page) return;
    if (initial) {
      s.cutoff = page.cutoff || 0;
      if (!s.previous && page.checkpoint) restoreCursor(s,page.checkpoint);
      // A 0.5.0 agent cursor has IDs but no saved descriptions. Rebuild silently once.
      s.importKnown = !!s.previous && !page.checkpoint && !s.cutoff;
    }
    s.more=page.next;
    for(const row of page.rows) {
      if (!Object.hasOwn(events,row.type) || s.feedIds.has(row.id)) continue;
      s.feedIds.add(row.id);
      s.feed.push({...row,user:s.login});
    }
  } catch { historyError(s); }
  finally {s.loadingHistory=false;}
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
async function clearHistory() {
  const list=[...sessions.values()];
  if (!list.length || !confirm(T(
    "Очистить историю активности всех подключённых аккаунтов на этом компьютере? Данные на GitHub останутся без изменений.",
    "Clear activity for all connected accounts on this PC? This leaves GitHub unchanged."
  ))) return;
  const cutoff=await activityRequest({action:"clear",accounts:list.map(s=>s.id)});
  if (!Number.isFinite(cutoff)) throw "history";
  for(const s of list) {
    ++s.historyGeneration;
    s.cutoff=cutoff;
    s.importKnown=false;
    s.more=null;
    s.feed=s.feed.filter(e=>e.time>cutoff);
    s.feedIds=new Set(s.feed.map(e=>e.id));
    s.unsaved=s.unsaved.filter(e=>e.time>cutoff);
  }
  renderFeed();
}
