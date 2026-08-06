/* ============================================================
   goals.js — 長期目標（標籤形式）
   ============================================================ */

function renderGoals(){
  $("#goalList").innerHTML = DB.goals.map((g,i) =>
    `<span class="tag">${esc(g)}<button data-i="${i}" aria-label="刪除目標">×</button></span>`
  ).join("") || '<span class="empty">還沒有目標，加一個吧。</span>';

  $("#goalList").querySelectorAll("button").forEach(b => b.onclick = () => {
    DB.goals.splice(+b.dataset.i,1); save(); renderGoals();
  });
}

function initGoals(){
  $("#goalAdd").onclick = () => {
    const v = $("#goalInput").value.trim(); if(!v) return;
    DB.goals.push(v); $("#goalInput").value = ""; save(); renderGoals();
  };
  $("#goalInput").addEventListener("keydown", e => { if(e.key==="Enter") $("#goalAdd").click(); });
}
