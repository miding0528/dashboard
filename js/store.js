/* ============================================================
   store.js — 資料層 ＋ 共用小工具
   ------------------------------------------------------------
   P1 之後，資料的真實來源是 Google Sheets（透過 Apps Script）。
   localStorage 從「主要儲存」降級為兩個角色：
     1. 快取——開頁時先拿它畫面，不用空白等 1～2 秒
     2. 退路——沒設定後端或連線失敗時，至少還能單機用

   注意：這些檔案是用一般 <script> 載入（不是 module），共用同一個
   全域範圍。載入順序在 index.html 底部，store.js 要排在模組之前。
   ============================================================ */

const KEY = "lena-dashboard-v1";

function defaults(){
  return {
    quote:"把疑惑說出來，答案通常就在對話裡。",
    goals:[],           // [{id,name,category,priority,date,pct,done,note}]
    projects:[],        // 同上，category 固定為「專案」
    todos:[],           // [{id,text,done}]
    notes:[],           // [{id,text,time}]
    events:{},          // 自建快速事件 {"2026-08-09":["深藍","全家福"]}（存 Sheets）
    gcal:{},            // Google Calendar 行程（唯讀）{"2026-08-09":[{title,time}]}
    netAsset:null,
    showAsset:false,
    類別選項:["技能樹","職涯","財務","健康","專案","體驗"],
    優先級選項:["🔥 High (必做)","⚠️ Medium (應做)","☕ Low (想做)"],
  };
}

let DB = defaults();

/** 目前是否走雲端（false = 單機模式） */
let CLOUD = false;

/* ---------- 舊資料轉換 ----------
   P1 之前，goals / notes 存的是純字串陣列（["環遊世界", …]），
   todos / projects 也沒有 id。舊使用者的瀏覽器裡還留著那份快取，
   若不轉換，畫面會顯示成 undefined。這裡統一補成新結構。 */
function migrate_(db){
  db.goals = (db.goals || []).map(g =>
    typeof g === 'string'
      ? { id: uid(), name: g, category: '體驗', priority: '☕ Low (想做)', date: '', pct: 0, done: false, note: '' }
      : { id: g.id || uid(), category: '體驗', priority: '☕ Low (想做)', date: '', pct: 0, done: false, note: '', ...g }
  );

  db.projects = (db.projects || []).map(p => ({
    id: p.id || uid(), name: p.name, category: '專案',
    priority: p.priority || '⚠️ Medium (應做)',
    date: p.date || '', pct: p.pct || 0,
    done: p.done ?? (p.pct >= 100), note: p.note || '',
  }));

  db.todos = (db.todos || []).map(t =>
    typeof t === 'string'
      ? { id: uid(), text: t, done: false, priority: '⚠️ Medium (應做)', due: '', project: '', note: '', created: '' }
      : { id: t.id || uid(), text: t.text, done: !!t.done,
          priority: t.priority || '⚠️ Medium (應做)', due: t.due || '',
          project: t.project || '', note: t.note || '', created: t.created || '' }
  );

  db.notes = (db.notes || []).map(n =>
    typeof n === 'string'
      ? { id: uid(), text: n, time: new Date().toISOString() }
      : { id: n.id || uid(), text: n.text, time: n.time || new Date().toISOString() }
  );

  return db;
}

/* ---------- localStorage（快取／退路） ---------- */
function loadLocal(){
  try{
    const r = localStorage.getItem(KEY);
    if(r) DB = migrate_(Object.assign(defaults(), JSON.parse(r)));
  }catch(e){}
}
function saveLocal(){
  try{ localStorage.setItem(KEY, JSON.stringify(DB)); }catch(e){}
}

/* ---------- 啟動時載入 ---------- */
async function load(){
  loadLocal();                       // 先用快取，畫面不會空白

  if(!API.ready()){
    CLOUD = false;
    Status.show('單機模式・資料只存在這台裝置', 'local');
    return;
  }

  try{
    Status.show('同步中…', 'syncing');
    const data = await API.load();
    DB = migrate_(Object.assign(defaults(), data));
    CLOUD = true;
    saveLocal();                     // 更新快取
    Status.show('已同步', 'ok');
  }catch(err){
    CLOUD = false;
    Status.show('連不上雲端，暫時單機使用', 'error');
    console.error('[load] 連線失敗：', err);
  }
}

/* ---------- 儲存（樂觀更新 ＋ 延遲送出） ---------- */
let _saveTimer = null;
let _saving = false;
let _pending = false;

function save(){
  saveLocal();                       // 一律先寫本機，確保不掉資料
  if(!CLOUD) return;

  clearTimeout(_saveTimer);
  _saveTimer = setTimeout(flush, 1000);   // 1 秒內的連續操作合併成一次
}

async function flush(){
  if(!CLOUD) return;
  if(_saving){ _pending = true; return; }  // 正在送就先排隊，避免亂序

  _saving = true;
  try{
    Status.show('儲存中…', 'syncing');
    await API.save(DB);
    Status.show('已儲存', 'ok');
  }catch(err){
    Status.show('儲存失敗，已留在本機', 'error');
    console.error('[save] 寫入失敗：', err);
  }finally{
    _saving = false;
    if(_pending){ _pending = false; flush(); }
  }
}

/* 關閉分頁前，把還沒送出的變更補送 */
window.addEventListener('beforeunload', () => {
  if(CLOUD && _saveTimer){
    clearTimeout(_saveTimer);
    navigator.sendBeacon?.(
      CONFIG.API_URL,
      new Blob([JSON.stringify({ token: CONFIG.TOKEN, data: DB })], { type:'text/plain' })
    );
  }
});

/* ---------- 小工具 ---------- */
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2,"0");
const fmtKey = (y,m,d) => `${y}-${pad(m+1)}-${pad(d)}`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => Math.random().toString(36).slice(2,10);
