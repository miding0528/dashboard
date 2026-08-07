/* ============================================================
   todos.js — 待辦清單（優先級／截止日／細節／所屬專案）
   ------------------------------------------------------------
   參考成熟待辦軟體（Todoist、TickTick）的核心作法，但守住低摩擦原則：
   - 快速新增：打字＋Enter 就好，優先級與截止日是選配
   - 排序：逾期 → 今天 → 有期限 → 無期限 → 已完成沉底
   - 點「⋯」展開細節卡：備註、所屬專案、期限與優先級都在裡面改
   - 與專案聯動：待辦掛上專案後，該專案進度自動 = 已完成／總數
   資料結構：{id, text, done, priority, due, project, note, created}
   ============================================================ */

/** 優先級定義（沿用 Notion 的三級制） */
const PRI = {
  '🔥 High (必做)':   { short:'必做', cls:'p-high', rank:0 },
  '⚠️ Medium (應做)': { short:'應做', cls:'p-mid',  rank:1 },
  '☕ Low (想做)':    { short:'想做', cls:'p-low',  rank:2 },
};
const PRI_DEFAULT = '⚠️ Medium (應做)';

let openTodoId = null;    // 目前展開細節卡的待辦

function todayKey_(){
  const n = new Date();
  return fmtKey(n.getFullYear(), n.getMonth(), n.getDate());
}

/** 截止日徽章：逾期紅、今天黃、未來灰 */
function dueBadge_(t){
  if(!t.due) return '';
  const mmdd = t.due.slice(5).replace('-','/');
  if(t.done) return `<span class="due-badge">${mmdd}</span>`;
  const tk = todayKey_();
  if(t.due <  tk) return '<span class="due-badge overdue">逾期</span>';
  if(t.due === tk) return '<span class="due-badge today">今天</span>';
  return `<span class="due-badge">${mmdd}</span>`;
}

function sortedTodos_(){
  const tk = todayKey_();
  const grp = t => t.done ? 5 : (t.due && t.due < tk) ? 0 : (t.due === tk) ? 1 : t.due ? 2 : 3;
  return [...DB.todos].sort((a,b) =>
    grp(a) - grp(b)
    || (PRI[a.priority]?.rank ?? 1) - (PRI[b.priority]?.rank ?? 1)
    || (a.due || '9999').localeCompare(b.due || '9999'));
}

function renderTodos(){
  $("#todoList").innerHTML = sortedTodos_().map(t => {
    const p = PRI[t.priority] || PRI[PRI_DEFAULT];
    const open = t.id === openTodoId;
    const projOpts = ['<option value="">（無）</option>']
      .concat(DB.projects.map(pr =>
        `<option value="${esc(pr.name)}" ${pr.name===t.project?'selected':''}>${esc(pr.name)}</option>`))
      .join('');
    return `
    <li class="trow" data-id="${t.id}">
      <div class="row">
        <input type="checkbox" class="chk" ${t.done?"checked":""} aria-label="完成待辦">
        <span class="pchip ${p.cls}">${p.short}</span>
        <span class="${t.done?"todo-done":""}" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.text)}</span>
        ${dueBadge_(t)}
        ${t.note ? '<span class="has-note" title="有備註">✎</span>' : ''}
        ${t.project ? `<span class="proj-link" title="所屬專案">${esc(t.project)}</span>` : ''}
        <button class="ghost" data-exp aria-label="編輯細節" aria-expanded="${open}">⋯</button>
        <button class="ghost" data-del aria-label="刪除待辦">×</button>
      </div>
      <div class="detail" ${open?'':'hidden'}>
        <label>截止日<input type="date" data-f="due" value="${t.due||''}"></label>
        <label>優先級<select data-f="priority">
          ${Object.keys(PRI).map(k=>`<option value="${k}" ${k===(t.priority||PRI_DEFAULT)?'selected':''}>${PRI[k].short}</option>`).join('')}
        </select></label>
        <label>所屬專案<select data-f="project">${projOpts}</select></label>
        <label class="full">備註<textarea data-f="note" rows="2" placeholder="細節、連結、下一步…">${esc(t.note||'')}</textarea></label>
      </div>
    </li>`;
  }).join("") || '<li class="empty">目前沒有待辦。</li>';

  // 列表有排序，一律用 id 找回資料，不能用索引
  $("#todoList").querySelectorAll(".trow").forEach(li => {
    const t = DB.todos.find(x => x.id === li.dataset.id);
    if(!t) return;

    li.querySelector(".chk").onchange = e => {
      t.done = e.target.checked;
      recalcProjects(); save();
      renderTodos(); renderProjects(); renderCal(); renderUpcoming();
    };
    li.querySelector("[data-del]").onclick = () => {
      DB.todos = DB.todos.filter(x => x.id !== t.id);
      recalcProjects(); save();
      renderTodos(); renderProjects(); renderCal(); renderUpcoming();
    };
    li.querySelector("[data-exp]").onclick = () => {
      openTodoId = openTodoId === t.id ? null : t.id;
      renderTodos();
    };
    li.querySelectorAll(".detail [data-f]").forEach(inp => inp.onchange = () => {
      t[inp.dataset.f] = inp.value;
      recalcProjects(); save();
      renderTodos(); renderProjects(); renderCal(); renderUpcoming();
    });
  });
}

function initTodos(){
  $("#todoAdd").onclick = () => {
    const v = $("#todoInput").value.trim(); if(!v) return;
    DB.todos.push({
      id: uid(), text: v, done: false,
      priority: $("#todoPri").value || PRI_DEFAULT,
      due: $("#todoDue").value || '',
      project: '', note: '',
      created: todayKey_(),
    });
    $("#todoInput").value = ""; $("#todoDue").value = "";
    save(); renderTodos(); renderCal(); renderUpcoming();
  };
  $("#todoInput").addEventListener("keydown", e => { if(e.key==="Enter") $("#todoAdd").click(); });
}
