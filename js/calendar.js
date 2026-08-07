/* ============================================================
   calendar.js — 月曆 ＋ 日卡片 ＋ 近七日行程
   ------------------------------------------------------------
   點任一天會展開「日卡片」，整合當天所有資訊（參考 Google Calendar
   / Notion Calendar 的 day view）：
     📅 行程   — Google 日曆（唯讀、帶時間）＋ 自建快速事件（可刪）
     ☑ 待辦   — 當天到期的待辦，可直接勾選完成
     🎯 截止   — 當天到期的里程碑與專案
   月曆格子：事件最多顯示 2 筆；有待辦到期時，日期旁顯示小徽章。
   近七日行程合併以上全部來源。
   ============================================================ */

let calY, calM, selKey = null;

function initCal(){
  const n = new Date();
  calY = n.getFullYear();
  calM = n.getMonth();
}

/** 某天的行程（Google 在前、自建在後） */
function dayEvents_(key){
  const g = (DB.gcal?.[key] || []).map(ev => ({
    label: ev.time ? `${ev.time} ${ev.title}` : ev.title,
    gcal: true,
  }));
  const own = (DB.events[key] || []).map((e,i) => ({ label: e, gcal: false, idx: i }));
  return g.concat(own);
}

/** 某天到期的里程碑＋專案（未完成優先） */
function dayMilestones_(key){
  return DB.goals.concat(DB.projects).filter(x => x.date === key);
}

function renderCal(){
  $("#calTitle").textContent = `${calY} 年 ${calM+1} 月`;
  const first = new Date(calY,calM,1).getDay();
  const days  = new Date(calY,calM+1,0).getDate();
  const today = new Date();
  const tKey  = fmtKey(today.getFullYear(), today.getMonth(), today.getDate());

  let html = "", cell = 0;
  html += "<tr>";
  for(let i=0;i<first;i++){ html += '<td class="off"></td>'; cell++; }
  for(let d=1;d<=days;d++){
    const key   = fmtKey(calY,calM,d);
    const evs   = dayEvents_(key);
    const nDue  = DB.todos.filter(t => !t.done && t.due === key).length;
    const nMile = dayMilestones_(key).filter(x => !x.done).length;
    const shown = evs.slice(0,2).map(ev =>
      `<div class="ev${ev.gcal?' g':''}">${esc(ev.label)}</div>`).join("");
    const more  = evs.length>2 ? `<div class="ev-more">+${evs.length-2} 更多</div>` : "";
    const badge = (nDue+nMile) ? `<span class="cell-cnt" title="待辦/截止">${nDue+nMile}</span>` : "";
    const cls   = [key===tKey?"today":"", key===selKey?"sel":""].join(" ");
    html += `<td class="${cls}" data-key="${key}"><span class="d">${d}</span>${badge}${shown}${more}</td>`;
    cell++;
    if(cell%7===0 && d<days) html += "</tr><tr>";
  }
  while(cell%7!==0){ html += '<td class="off"></td>'; cell++; }
  html += "</tr>";

  $("#calBody").innerHTML = html;
  $("#calBody").querySelectorAll("td[data-key]").forEach(td => td.onclick = () => {
    selKey = td.dataset.key; renderCal(); renderDayEditor();
  });
}

/* ---------- 日卡片 ---------- */
function renderDayEditor(){
  const box = $("#dayEditor");
  if(!selKey){ box.style.display = "none"; return; }
  box.style.display = "block";

  const [y,m,d] = selKey.split("-");
  $("#dayTitle").textContent = `${+m} 月 ${+d} 日`;

  const evs   = dayEvents_(selKey);
  const todos = DB.todos.filter(t => t.due === selKey);
  const miles = dayMilestones_(selKey);

  let html = '';

  /* 行程 */
  html += `<div class="day-sec"><h4>📅 行程</h4>`;
  html += evs.map(ev => ev.gcal
    ? `<div class="row"><span class="gcal-mark" title="來自 Google 日曆">G</span><span>${esc(ev.label)}</span></div>`
    : `<div class="row"><span>${esc(ev.label)}</span><span class="spacer"></span>
       <button class="ghost" data-ev-del="${ev.idx}" aria-label="刪除事件">×</button></div>`
  ).join("") || '<div class="empty">沒有行程。</div>';
  html += `</div>`;

  /* 到期待辦 */
  if(todos.length){
    html += `<div class="day-sec"><h4>☑ 到期待辦</h4>`;
    html += todos.map(t => {
      const p = PRI[t.priority] || PRI[PRI_DEFAULT];
      return `<div class="row">
        <input type="checkbox" class="chk" data-td="${t.id}" ${t.done?'checked':''} aria-label="完成待辦">
        <span class="pchip ${p.cls}">${p.short}</span>
        <span class="${t.done?'todo-done':''}">${esc(t.text)}</span>
      </div>`;
    }).join("");
    html += `</div>`;
  }

  /* 截止的里程碑／專案 */
  if(miles.length){
    html += `<div class="day-sec"><h4>🎯 截止</h4>`;
    html += miles.map(x => `<div class="row">
      <span class="pchip p-mid">${esc(x.category || '目標')}</span>
      <span class="${x.done?'todo-done':''}">${esc(x.name)}</span>
      ${x.category==='專案' ? `<span class="task-count">${x.pct}%</span>` : ''}
    </div>`).join("");
    html += `</div>`;
  }

  $("#dayCard").innerHTML = html;

  /* 綁事件 */
  $("#dayCard").querySelectorAll("[data-ev-del]").forEach(b => b.onclick = () => {
    DB.events[selKey].splice(+b.dataset.evDel, 1);
    if(!DB.events[selKey].length) delete DB.events[selKey];
    save(); renderCal(); renderDayEditor(); renderUpcoming();
  });
  $("#dayCard").querySelectorAll(".chk[data-td]").forEach(c => c.onchange = () => {
    const t = DB.todos.find(x => x.id === c.dataset.td);
    if(!t) return;
    t.done = c.checked;
    recalcProjects(); save();
    renderTodos(); renderProjects(); renderCal(); renderDayEditor(); renderUpcoming();
  });

  $("#evInput").focus();
}

/* ---------- 近七日行程（四種來源合併） ---------- */
function renderUpcoming(){
  const now = new Date(); now.setHours(0,0,0,0);
  const items = [];
  for(let i=0;i<7;i++){
    const d = new Date(now); d.setDate(now.getDate()+i);
    const key = fmtKey(d.getFullYear(), d.getMonth(), d.getDate());
    const label = d.toLocaleDateString("zh-TW",{month:"numeric",day:"numeric",weekday:"short"});

    dayEvents_(key).forEach(ev => items.push({ label, html:
      `${ev.gcal ? '<span class="gcal-mark" title="Google 日曆">G</span>' : ''}<span>${esc(ev.label)}</span>` }));

    DB.todos.filter(t => !t.done && t.due === key).forEach(t => {
      const p = PRI[t.priority] || PRI[PRI_DEFAULT];
      items.push({ label, html:
        `<span class="pchip ${p.cls}">${p.short}</span><span>${esc(t.text)}</span>` });
    });

    dayMilestones_(key).filter(x => !x.done).forEach(x => items.push({ label, html:
      `<span>🎯 ${esc(x.name)}</span>` }));
  }

  $("#upcoming").innerHTML = items.map(it => `
    <li class="row"><span class="up-date">${it.label}</span>${it.html}</li>`
  ).join("") || '<li class="empty">接下來七天沒有行程——或者，還沒寫進來。</li>';
}

function initCalendar(){
  $("#evAdd").onclick = () => {
    const v = $("#evInput").value.trim(); if(!v || !selKey) return;
    (DB.events[selKey] = DB.events[selKey] || []).push(v);
    $("#evInput").value = ""; save(); renderCal(); renderDayEditor(); renderUpcoming();
  };
  $("#evInput").addEventListener("keydown", e => { if(e.key==="Enter") $("#evAdd").click(); });
  $("#calPrev").onclick = () => { calM--; if(calM<0){ calM=11; calY--; } renderCal(); };
  $("#calNext").onclick = () => { calM++; if(calM>11){ calM=0; calY++; } renderCal(); };
}
