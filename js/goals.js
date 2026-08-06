/* ============================================================
   goals.js — 長期目標／里程碑（標籤形式）
   ------------------------------------------------------------
   P1 起資料結構改為物件：{id, name, category, priority, date, pct, done, note}
   並沿用 Notion 的六大類別。類別=「專案」的項目由 projects.js 負責，
   不會出現在這裡。
   ============================================================ */

/** 各類別的顏色（對應 css 的 .cat-* ） */
const CAT_CLASS = {
  '技能樹':'cat-skill', '職涯':'cat-career', '財務':'cat-money',
  '健康':'cat-health', '專案':'cat-proj', '體驗':'cat-exp',
};

function renderGoals(){
  $("#goalList").innerHTML = DB.goals.map((g,i) => {
    const cls = CAT_CLASS[g.category] || '';
    return `<span class="tag ${cls}">
      ${g.category ? `<b class="cat">${esc(g.category)}</b>` : ''}
      ${esc(g.name)}
      <button data-i="${i}" aria-label="刪除目標">×</button>
    </span>`;
  }).join("") || '<span class="empty">還沒有目標，加一個吧。</span>';

  $("#goalList").querySelectorAll("button").forEach(b => b.onclick = () => {
    DB.goals.splice(+b.dataset.i,1); save(); renderGoals();
  });
}

/** 把類別下拉選單的選項填好（選項來自後端，與 Notion 同一套） */
function fillGoalCats(){
  const sel = $("#goalCat");
  if(!sel) return;
  const cats = (DB.類別選項 || []).filter(c => c !== '專案');   // 專案走另一張卡
  sel.innerHTML = cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
}

function initGoals(){
  $("#goalAdd").onclick = () => {
    const v = $("#goalInput").value.trim(); if(!v) return;
    DB.goals.push({
      id: uid(),
      name: v,
      category: $("#goalCat")?.value || '體驗',
      priority: '☕ Low (想做)',
      date: '', pct: 0, done: false, note: '',
    });
    $("#goalInput").value = ""; save(); renderGoals();
  };
  $("#goalInput").addEventListener("keydown", e => { if(e.key==="Enter") $("#goalAdd").click(); });
}
