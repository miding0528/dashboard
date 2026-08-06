/* ============================================================
   notes.js — 隨手記
   P1 起資料結構為物件：{id, text, time}
   ============================================================ */

function renderNotes(){
  $("#noteList").innerHTML = DB.notes.map((n,i) => `
    <li class="row"><span>${esc(n.text)}</span><span class="spacer"></span>
    <button class="ghost" data-del="${i}" aria-label="刪除記事">×</button></li>`
  ).join("") || '<li class="empty">腦袋清空中。</li>';

  $("#noteList").querySelectorAll("[data-del]").forEach(b => b.onclick = () => {
    DB.notes.splice(+b.dataset.del,1); save(); renderNotes();
  });
}

function initNotes(){
  $("#noteAdd").onclick = () => {
    const v = $("#noteInput").value.trim(); if(!v) return;
    DB.notes.unshift({ id: uid(), text: v, time: new Date().toISOString() });
    $("#noteInput").value = ""; save(); renderNotes();
  };
  $("#noteInput").addEventListener("keydown", e => { if(e.key==="Enter") $("#noteAdd").click(); });
}
