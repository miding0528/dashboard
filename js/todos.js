/* ============================================================
   todos.js — 待辦清單
   P1 起資料結構為物件：{id, text, done}
   ============================================================ */

function renderTodos(){
  $("#todoList").innerHTML = DB.todos.map((t,i) => `
    <li class="row">
      <input type="checkbox" class="chk" data-i="${i}" ${t.done?"checked":""} aria-label="完成待辦">
      <span class="${t.done?"todo-done":""}">${esc(t.text)}</span>
      <span class="spacer"></span>
      <button class="ghost" data-del="${i}" aria-label="刪除待辦">×</button>
    </li>`).join("") || '<li class="empty">目前沒有待辦。</li>';

  $("#todoList").querySelectorAll(".chk").forEach(c => c.onchange = () => {
    DB.todos[+c.dataset.i].done = c.checked; save(); renderTodos();
  });
  $("#todoList").querySelectorAll("[data-del]").forEach(b => b.onclick = () => {
    DB.todos.splice(+b.dataset.del,1); save(); renderTodos();
  });
}

function initTodos(){
  $("#todoAdd").onclick = () => {
    const v = $("#todoInput").value.trim(); if(!v) return;
    DB.todos.push({ id: uid(), text: v, done: false });
    $("#todoInput").value = ""; save(); renderTodos();
  };
  $("#todoInput").addEventListener("keydown", e => { if(e.key==="Enter") $("#todoAdd").click(); });
}
