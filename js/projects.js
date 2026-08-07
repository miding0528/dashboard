/* ============================================================
   projects.js — 專案進度（與待辦聯動）
   ------------------------------------------------------------
   參考 Asana / Notion 的做法：專案不是孤立的百分比，而是任務的容器。
   - 待辦在細節卡選「所屬專案」→ 專案進度自動 = 已完成任務／總任務
   - 沒掛任務的專案，維持原本的手動拉桿
   - 專案可設截止日，逾期未完成會標紅；截止日也會出現在日曆與近七日
   資料結構：{id, name, category:'專案', priority, date, pct, done, note}
   ============================================================ */

let openProjId = null;

function projTasks_(name){ return DB.todos.filter(t => t.project === name); }

/** 重算所有有掛任務的專案進度（待辦增刪勾選後呼叫） */
function recalcProjects(){
  DB.projects.forEach(p => {
    const ts = projTasks_(p.name);
    if(ts.length){
      p.pct  = Math.round(ts.filter(t => t.done).length / ts.length * 100);
      p.done = p.pct >= 100;
    }
  });
}

function renderProjects(){
  $("#projList").innerHTML = DB.projects.map(p => {
    const ts   = projTasks_(p.name);
    const auto = ts.length > 0;
    const open = p.id === openProjId;
    const dl = p.date
      ? `<span class="due-badge ${(!p.done && p.date < todayKey_()) ? 'overdue' : ''}">${p.date.slice(5).replace('-','/')}</span>`
      : '';
    return `
    <li class="trow" data-id="${p.id}">
      <div class="row">
        <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name)}</span>
        ${auto
          ? `<span class="bar"><i style="width:${p.pct}%"></i></span>
             <span class="task-count">${ts.filter(t=>t.done).length}/${ts.length} 任務</span>`
          : `<input type="range" min="0" max="100" step="5" value="${p.pct}" aria-label="${esc(p.name)} 進度">`}
        <span class="pct">${p.pct}%</span>
        ${dl}
        <button class="ghost" data-exp aria-label="專案細節" aria-expanded="${open}">⋯</button>
        <button class="ghost" data-del aria-label="刪除專案">×</button>
      </div>
      <div class="detail" ${open?'':'hidden'}>
        <label>截止日<input type="date" data-f="date" value="${p.date||''}"></label>
        <label class="full">備註<textarea data-f="note" rows="2" placeholder="目標、範圍、下一步…">${esc(p.note||'')}</textarea></label>
        ${auto
          ? `<div class="full linked-tasks">
               <div class="detail-hint">此專案的任務（可直接勾選）：</div>
               ${ts.map(t => `
                 <div class="row"><input type="checkbox" class="chk" data-tid="${t.id}" ${t.done?'checked':''} aria-label="完成任務">
                 <span class="${t.done?'todo-done':''}">${esc(t.text)}</span></div>`).join('')}
             </div>`
          : '<p class="full detail-hint">到待辦的「⋯」把任務掛進這個專案，進度就會自動計算。</p>'}
      </div>
    </li>`;
  }).join("") || '<li class="empty">還沒有進行中的專案。</li>';

  $("#projList").querySelectorAll(".trow").forEach(li => {
    const p = DB.projects.find(x => x.id === li.dataset.id);
    if(!p) return;

    const range = li.querySelector("input[type=range]");
    if(range) range.oninput = () => {
      p.pct = +range.value; p.done = p.pct >= 100; save();
      li.querySelector(".pct").textContent = p.pct + "%";
    };
    li.querySelector("[data-del]").onclick = () => {
      DB.projects = DB.projects.filter(x => x.id !== p.id);
      save(); renderProjects(); renderTodos(); renderCal(); renderUpcoming();
    };
    li.querySelector("[data-exp]").onclick = () => {
      openProjId = openProjId === p.id ? null : p.id;
      renderProjects();
    };
    li.querySelectorAll(".detail [data-f]").forEach(inp => inp.onchange = () => {
      p[inp.dataset.f] = inp.value;
      save(); renderProjects(); renderCal(); renderUpcoming();
    });
    // 在專案卡裡直接勾任務
    li.querySelectorAll(".detail .chk[data-tid]").forEach(c => c.onchange = () => {
      const t = DB.todos.find(x => x.id === c.dataset.tid);
      if(!t) return;
      t.done = c.checked;
      recalcProjects(); save();
      renderTodos(); renderProjects(); renderCal(); renderUpcoming();
    });
  });
}

function initProjects(){
  $("#projAdd").onclick = () => {
    const v = $("#projInput").value.trim(); if(!v) return;
    DB.projects.push({
      id: uid(), name: v, category: '專案',
      priority: '⚠️ Medium (應做)', date: '', pct: 0, done: false, note: '',
    });
    $("#projInput").value = ""; save(); renderProjects();
  };
  $("#projInput").addEventListener("keydown", e => { if(e.key==="Enter") $("#projAdd").click(); });
}
