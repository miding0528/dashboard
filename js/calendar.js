/* ============================================================
   calendar.js — 月曆 ＋ 近七日行程
   註：目前事件存在 localStorage。P1 之後這裡會改成直接讀 Google Calendar。
   ============================================================ */

let calY, calM, selKey = null;

function initCal(){
  const n = new Date();
  calY = n.getFullYear();
  calM = n.getMonth();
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
    const evs   = DB.events[key] || [];
    const shown = evs.slice(0,2).map(e => `<div class="ev">${esc(e)}</div>`).join("");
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

  const evs = DB.events[selKey] || [];
  $("#dayEvents").innerHTML = evs.map((e,i) => `
    <li class="row"><span>${esc(e)}</span><span class="spacer"></span>
    <button class="ghost" data-i="${i}" aria-label="刪除事件">×</button></li>`
  ).join("") || '<li class="empty">這天還沒有事件。</li>';

  $("#dayEvents").querySelectorAll("button").forEach(b => b.onclick = () => {
    DB.events[selKey].splice(+b.dataset.i,1);
    if(!DB.events[selKey].length) delete DB.events[selKey];
    save(); renderCal(); renderDayEditor(); renderUpcoming();
  });

  $("#evInput").focus();
}

/* 近七日行程：從月曆事件自動撈 */
function renderUpcoming(){
  const now = new Date(); now.setHours(0,0,0,0);
  const items = [];
  for(let i=0;i<7;i++){
    const d = new Date(now); d.setDate(now.getDate()+i);
    const key = fmtKey(d.getFullYear(), d.getMonth(), d.getDate());
    (DB.events[key]||[]).forEach(e => items.push({
      key,
      label: d.toLocaleDateString("zh-TW",{month:"numeric",day:"numeric",weekday:"short"}),
      e
    }));
  }
  $("#upcoming").innerHTML = items.map(it => `
    <li class="row"><span class="up-date">${it.label}</span><span>${esc(it.e)}</span></li>`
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
