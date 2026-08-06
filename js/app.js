/* ============================================================
   app.js — 啟動點
   說明：所有模組都拆成「render*（畫）」和「init*（綁事件）」兩種函式，
        這裡統一叫一次。日後新增模組，就在這裡加一行。
   ============================================================ */

load();

/* 綁事件（只需一次） */
initGreet();
initGoals();
initTodos();
initProjects();
initNotes();
initFinance();
initCalendar();

/* 畫面 */
renderGreet();
renderQuote();
renderGoals();
renderTodos();
renderProjects();
renderNotes();
renderAsset();
initCal();
renderCal();
renderUpcoming();

/* 分頁路由（放最後，確保各頁內容都已就緒） */
initRouter();
