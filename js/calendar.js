/* ============================================================
   calendar.js — 月曆 ＋ 近七日行程
   ------------------------------------------------------------
   P1 起有兩種事件並存顯示：
   1. Google Calendar 行程（DB.gcal）——唯讀，後端直接讀，不複製進 Sheets。
      樣式帶墨綠左邊條，有時間就顯示時間。
   2. 自建快速事件（DB.events）——點日期新增，存 Sheets，可刪除。
      樣式維持原本的芥黃左邊條。
   ============================================================ */

let calY, calM, selKey = null;

function initCal(){
  const n = new Date();
  calY = n.getFullYear();
  calM = n.getMonth();
}

/** 取某天要顯示的全部事件（Google 在前、自建在後） */
function dayEvents_(key){
  const g = (DB.gcal?.[key] || []).map(ev => ({
    label: ev.time ? `${ev.time} ${ev.title}` : ev.title,
    gcal: true,
  }));
  const own = (DB.events[key] || []).map((e,i) => ({ label: e, gcal: false, idx: i }));
  return g.concat(own);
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
    const shown = evs.slice(0,2).map(ev =>
      `<div class="ev${ev.gcal?' g':''}">${esc(ev.label)}</div>`).join("");
    const more  = evs.length>2 ? `<div class="ev-more">+${evs.length-2} 更多</div>` : "";
    const cls   = [key===tKey?"today":"", key===selKey?"sel":""].join(" ");
    html += `<td class="${cls}" data-key="${key}" data-d="${d}"><span class="d">${d}</span>${shown}${more}</td>`;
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

function renderDayEditor(){
  const box = $("#dayEditor");
  if(!selKey){ box.style.display = "none"; return; }
  box.style.display = "block";

  const [y,m,d] = selKey.split("-");
  $("#dayTitle").textContent = `${+m} 月 ${+d} 日的事件`;

  const evs = dayEvents_(selKey);
  $("#dayEvents").innerHTML = evs.map(ev => ev.gcal
    ? `<li class="row"><span class="gcal-mark" title="來自 Google 日曆">G</span>
       <span>${esc(ev.label)}</span><span class="spacer"></span></li>`
    : `<li class="row"><span>${esc(ev.label)}</span><span class="spacer"></span>
       <button class="ghost" data-i="${ev.idx}" aria-label="刪除事件">×</button></li>`
  ).join("") || '<li class="empty">這天還沒有事件。</li>';

  $("#dayEvents").querySelectorAll("button[data-i]").forEach(b => b.onclick = () => {
    DB.events[selKey].splice(+b.dataset.i,1);
    if(!DB.events[selKey].length) delete DB.events[selKey];
    save(); renderCal(); renderDayEditor(); renderUpcoming();
  });

  $("#evInput").focus();
}

/* 近七日行程：Google 行程＋自建事件合併 */
function renderUpcoming(){
  const now = new Date(); now.setHours(0,0,0,0);
  const items = [];
  for(let i=0;i<7;i++){
    const d = new Date(now); d.setDate(now.getDate()+i);
    const key = fmtKey(d.getFullYear(), d.getMonth(), d.getDate());
    const label = d.toLocaleDateString("zh-TW",{month:"numeric",day:"numeric",weekday:"short"});
    dayEvents_(key).forEach(ev => items.push({ label, ev }));
  }
  $("#upcoming").innerHTML = items.map(it => `
    <li class="row"><span class="up-date">${it.label}</span>
    ${it.ev.gcal ? '<span class="gcal-mark" title="來自 Google 日曆">G</span>' : ''}
    <span>${esc(it.ev.label)}</span></li>`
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
