/* ============================================================
   app.js — 啟動點
   說明：所有模組都拆成「render*（畫）」和「init*（綁事件）」兩種函式，
        這裡統一叫一次。日後新增模組，就在這裡加一行。

   P1 起 load() 需要等後端回應，所以整個啟動流程改成 async。
   ============================================================ */

function renderAll(){
  renderQuote();
  fillGoalCats();
  renderGoals();
  renderTodos();
  renderProjects();
  renderNotes();
  renderAsset();
  renderCal();
  renderUpcoming();
}

async function boot(){
  Status.init();
  initCloudConfig();

  // 綁事件（只需一次，與資料無關，可先做）
  initGreet();
  initGoals();
  initTodos();
  initProjects();
  initNotes();
  initFinance();
  initCalendar();

  renderGreet();
  initCal();

  await load();      // 先讀快取畫面、再同步雲端
  renderAll();

  initRouter();      // 路由放最後，確保各頁內容都已就緒
}

boot();
