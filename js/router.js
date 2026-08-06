/* ============================================================
   router.js — 分頁切換（hash 路由）
   ------------------------------------------------------------
   為什麼這樣做？
   整個網站還是「一個 index.html」，但用網址後面的 #hash 決定顯示哪一頁：
     .../index.html#finance  → 顯示財務頁
   好處有三個：
     1. 手機的「上一頁」會正常運作（因為 hash 有進瀏覽器歷史）
     2. 可以把某一頁加書籤、直接連過去
     3. 之後做成 PWA 時，每頁像獨立畫面，體驗才順
   作法很單純：把所有 .page 藏起來，只把 hash 對應的那頁加上 .on。
   ============================================================ */

const PAGES = ["overview","finance","card","lumi","travel","body","bibo","life"];

function showPage(id){
  if(!PAGES.includes(id)) id = "overview";

  document.querySelectorAll(".page").forEach(p => {
    p.classList.toggle("on", p.dataset.view === id);
  });
  document.querySelectorAll("nav a[data-page]").forEach(a => {
    a.classList.toggle("on", a.dataset.page === id);
  });

  window.scrollTo(0,0);
}

function currentPage(){
  return (location.hash || "#overview").slice(1);
}

function initRouter(){
  // 網址 hash 變了（含使用者按上一頁／前進）就重新切換
  window.addEventListener("hashchange", () => showPage(currentPage()));

  // 側欄連結另外綁一次 click：hashchange 是非同步的，先切畫面比較跟手；
  // 而且點「已經在這一頁」的連結時 hash 沒變、不會觸發 hashchange，
  // 有這行才不會沒反應。
  document.querySelectorAll("nav a[data-page]").forEach(a => {
    a.addEventListener("click", () => showPage(a.dataset.page));
  });

  showPage(currentPage());
}
