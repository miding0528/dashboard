/* ============================================================
   projects.js — 專案進度（拉桿）
   ============================================================ */

function renderProjects(){
  $("#projList").innerHTML = DB.projects.map((p,i) => `
    <li class="row">
      <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name)}</span>
      <input type="range" min="0" max="100" step="5" value="${p.pct}" data-i="${i}" aria-label="${esc(p.name)} 進度">
      <span class="pct">${p.pct}%</span>
      <button class="ghost" data-del="${i}" aria-label="刪除專案">×</button>
    </li>`).join("") || '<li class="empty">還沒有進行中的專案。</li>';

  $("#projList").querySelectorAll("input[type=range]").forEach(r => r.oninput = () => {
    DB.projects[+r.dataset.i].pct = +r.value; save();
    r.nextElementSibling.textContent = r.value + "%";
  });
  $("#projList").querySelectorAll("[data-del]").forEach(b => b.onclick = () => {
    DB.projects.splice(+b.dataset.del,1); save(); renderProjects();
  });
}

function initProjects(){
  $("#projAdd").onclick = () => {
    const v = $("#projInput").value.trim(); if(!v) return;
    DB.projects.push({name:v,pct:0}); $("#projInput").value = ""; save(); renderProjects();
  };
  $("#projInput").addEventListener("keydown", e => { if(e.key==="Enter") $("#projAdd").click(); });
}
