/* ============================================================
   greet.js — 問候語、日期、每日一句
   ============================================================ */

function renderGreet(){
  const now = new Date(), h = now.getHours();
  const g = h<5 ? "夜深了" : h<11 ? "早安" : h<18 ? "午安" : "晚安";
  $("#greeting").textContent = `${g}，Lena`;
  $("#today").textContent = now.toLocaleDateString("zh-TW",{year:"numeric",month:"long",day:"numeric",weekday:"long"});
}

/* 每日一句（可直接點擊編輯） */
function renderQuote(){ $("#quote").textContent = DB.quote; }

function initGreet(){
  $("#quote").addEventListener("blur", () => {
    DB.quote = $("#quote").textContent.trim() || defaults().quote;
    save(); renderQuote();
  });
}
