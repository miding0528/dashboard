/* ============================================================
   store.js — 資料層 ＋ 共用小工具
   說明：整個網站的資料都放在 DB 這個物件裡，存進瀏覽器 localStorage。
        這是 P1 之後要換成「打 Apps Script API」的那一層，先保持原樣。
   注意：這些檔案是用一般 <script> 載入（不是 module），彼此共用同一個
        全域範圍。載入順序在 index.html 底部，store.js 要排最前面。
   ============================================================ */

const KEY = "lena-dashboard-v1";

function defaults(){
  return {
    quote:"把疑惑說出來，答案通常就在對話裡。",
    goals:["環遊世界","財富自由"],
    todos:[],
    projects:[],
    notes:[],
    events:{},          // {"2026-08-09":["深藍","全家福"]}
    netAsset:null,
    showAsset:false
  };
}

let DB = defaults();

function load(){
  try{ const r = localStorage.getItem(KEY); if(r) DB = Object.assign(defaults(), JSON.parse(r)); }
  catch(e){}
}
function save(){
  try{ localStorage.setItem(KEY, JSON.stringify(DB)); }
  catch(e){}
}

/* 小工具 */
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2,"0");
const fmtKey = (y,m,d) => `${y}-${pad(m+1)}-${pad(d)}`;
const esc = s => s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
