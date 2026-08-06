/* ============================================================
   notes.js — 隨手記
   ============================================================ */

function renderNotes(){
  $("#noteList").innerHTML = DB.notes.map((n,i) => `
    <li class="row"><span>${esc(n)}</span><span class="spacer"></span>
    <button class="ghost" data-del="${i}" aria-label="刪除記事">×</button></li>`
  ).join("") || '<li class="empty">腦袋清空中。</li>';

  $("#noteList").querySelectorAll("[data-del]").forEach(b => b.onclick = () => {
    DB.notes.splice(+b.dataset.del,1); save(); renderNotes();
  });
}

function initNotes(){
  $("#noteAdd").onclick = () => {
    const v = $("#noteInput").value.trim(); if(!v) return;
    DB.notes.unshift(v); $("#noteInput").value = ""; save(); renderNotes();
  };
  $("#noteInput").addEventListener("keydown", e => { if(e.key==="Enter") $("#noteAdd").click(); });
}
