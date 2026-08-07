/**
 * ============================================================
 * Lena 的工作台 — 後端 API（Google Apps Script Web App）
 * ============================================================
 *
 * 【這支程式在做什麼】
 * 它是前端（GitHub Pages）與 Google Sheets 之間唯一的橋樑。
 * 前端用 fetch 打這支程式的網址，它負責讀寫 Sheets 再回傳 JSON。
 *
 * 【使用步驟】
 * 1. 開一個新的 Google Sheets（名稱隨意，例如「Lena 工作台資料庫」）
 * 2. 上方選單 擴充功能 → Apps Script
 * 3. 把這整份程式碼貼進去，取代原本的內容，存檔
 * 4. 上方函式下拉選單選 setup，按「執行」→ 會要求授權，同意即可
 *    （會自動建好所有分頁與標題列，重複執行不會覆蓋既有資料）
 * 5. 右上角「部署」→「新增部署作業」
 *    - 類型選「網頁應用程式」
 *    - 執行身分：我
 *    - 誰可以存取：任何人          ← 必須選這個，前端才連得到
 * 6. 複製產生的網址，交給 Claude 填進 config.local.js
 *
 * 【安全提醒】
 * 「任何人可存取」代表**知道網址的人就能讀寫你的資料**，
 * 所以網址本身就是密碼：不要貼到公開的地方（它已被 .gitignore 排除）。
 * TOKEN 是第二道防線，執行 setup() 時會自動幫你產生一組隨機字串。
 *
 * 注意：TOKEN 存在 Apps Script 的「指令碼屬性」裡，**不寫在程式碼中**，
 * 所以這份檔案可以安全地放在公開的 GitHub repo。
 */

/** 讀取密鑰（存放於指令碼屬性，不落在程式碼裡） */
function getToken_() {
  return PropertiesService.getScriptProperties().getProperty('TOKEN') || '';
}

/* ============================================================
   分頁定義
   說明：欄位順序就是 Sheets 上的欄位順序，改這裡就會改資料表結構。
   ============================================================ */
const SHEETS = {
  設定:     ['鍵', '值'],
  里程碑:   ['ID', '任務名稱', '類別', '優先級', '執行日期', '進度', '完成', '備註'],
  // 注意：新欄位一律加在尾端，舊資料列才不會錯位
  待辦:     ['ID', '項目', '完成', '建立日期', '優先級', '截止日', '所屬專案', '備註'],
  隨手記:   ['ID', '時間', '內容'],
  行事曆事件: ['ID', '日期', '事件'],
};

/** 類別與優先級的選項（與 Notion 一致，供日後前端下拉選單使用） */
const 類別選項   = ['技能樹', '職涯', '財務', '健康', '專案', '體驗'];
const 優先級選項 = ['🔥 High (必做)', '⚠️ Medium (應做)', '☕ Low (想做)'];

/* ============================================================
   setup：建立所有分頁與標題列
   可重複執行；已存在的分頁只會補標題，不會清掉資料。
   ============================================================ */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  Object.keys(SHEETS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);

    const headers = SHEETS[name];
    sh.getRange(1, 1, 1, headers.length).setValues([headers])
      .setFontWeight('bold')
      .setBackground('#E4EBE7');
    sh.setFrozenRows(1);
  });

  // 預設值：只在「設定」分頁還沒有資料時寫入一次
  const 設定 = ss.getSheetByName('設定');
  if (設定.getLastRow() < 2) {
    設定.getRange(2, 1, 3, 2).setValues([
      ['quote', '把疑惑說出來，答案通常就在對話裡。'],
      ['netAsset', ''],
      ['showAsset', 'false'],
    ]);
  }

  // 把 Apps Script 預設產生的空白「工作表1」清掉
  const 預設 = ss.getSheetByName('工作表1') || ss.getSheetByName('Sheet1');
  if (預設 && ss.getSheets().length > 1) ss.deleteSheet(預設);

  // 產生密鑰（只在第一次執行時產生，之後沿用）
  const props = PropertiesService.getScriptProperties();
  let token = props.getProperty('TOKEN');
  if (!token) {
    token = Utilities.getUuid().replace(/-/g, '');
    props.setProperty('TOKEN', token);
  }

  SpreadsheetApp.getUi().alert(
    '建立完成！\n\n' +
    '所有分頁都已就緒。\n\n' +
    '你的 TOKEN（等一下要填進 config.local.js）：\n\n' +
    token + '\n\n' +
    '請先複製起來，接著執行「部署 → 新增部署作業」。'
  );
}

/** 忘記 TOKEN 時，執行這個函式就會再顯示一次 */
function 顯示TOKEN() {
  const t = getToken_();
  SpreadsheetApp.getUi().alert(t ? ('你的 TOKEN：\n\n' + t) : '尚未產生，請先執行 setup()');
}

/* ============================================================
   共用工具
   ============================================================ */
function sheet_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) throw new Error('找不到分頁：' + name + '（請先執行 setup）');
  return sh;
}

/** 讀取整個分頁，回傳物件陣列（用標題列當 key） */
function readSheet_(name) {
  const sh = sheet_(name);
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0];
  return values.slice(1)
    .filter(row => row.some(cell => cell !== '' && cell !== null))
    .map(row => {
      const obj = {};
      headers.forEach((h, i) => { obj[h] = row[i]; });
      return obj;
    });
}

/** 用物件陣列覆寫整個分頁（保留標題列） */
function writeSheet_(name, rows) {
  const sh = sheet_(name);
  const headers = SHEETS[name];

  // 清掉舊資料（標題列以下）
  if (sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, headers.length).clearContent();
  }
  if (!rows.length) return;

  const data = rows.map(r => headers.map(h => (r[h] === undefined || r[h] === null) ? '' : r[h]));
  sh.getRange(2, 1, data.length, headers.length).setValues(data);
}

/** 日期轉 YYYY-MM-DD 字串（Sheets 會把日期存成 Date 物件） */
function toDateStr_(v) {
  if (!v) return '';
  if (v instanceof Date) {
    return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(v);
}

function newId_() {
  return Utilities.getUuid().slice(0, 8);
}

/* ============================================================
   Google Calendar（唯讀）
   讀取範圍：上個月 1 號 ～ 三個月後月底，涵蓋月曆翻頁常用範圍。
   只讀不寫、不複製進 Sheets——Calendar 本身就是行程的真實來源。
   ============================================================ */
function readGcal_() {
  const out = {};
  try {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end   = new Date(now.getFullYear(), now.getMonth() + 4, 0);
    const tz = Session.getScriptTimeZone();

    CalendarApp.getAllCalendars().forEach(cal => {
      cal.getEvents(start, end).forEach(ev => {
        const s = ev.getStartTime();
        const key = Utilities.formatDate(s, tz, 'yyyy-MM-dd');
        (out[key] = out[key] || []).push({
          title: ev.getTitle() || '(無標題)',
          time: ev.isAllDayEvent() ? '' : Utilities.formatDate(s, tz, 'HH:mm'),
        });
      });
    });
    // 同一天內依時間排序（整天事件排最前）
    Object.keys(out).forEach(k => out[k].sort((a, b) => (a.time || '').localeCompare(b.time || '')));
  } catch (err) {
    // 尚未授權日曆權限時不要讓整個 API 掛掉，其餘功能照常
  }
  return out;
}

/**
 * 第一次啟用日曆功能時，在編輯器執行這個函式一次，
 * 讓 Google 跳出授權視窗（新增日曆讀取權限）。
 */
function 測試讀取日曆() {
  const g = readGcal_();
  const days = Object.keys(g).length;
  SpreadsheetApp.getUi().alert(
    days
      ? ('讀到 ' + days + ' 天有行程。授權成功！\n記得去「部署 → 管理部署作業」發布新版本。')
      : '授權成功，但這段期間內沒有讀到任何行程。\n記得去「部署 → 管理部署作業」發布新版本。'
  );
}

/* ============================================================
   組裝：Sheets → 前端要的 DB 格式
   前端的資料結構維持原樣，轉換都在這裡做，
   這樣前端幾乎不用改，日後 UI 升級時再調整這裡即可。
   ============================================================ */
function buildDB_() {
  // --- 設定（key-value）---
  const 設定 = {};
  readSheet_('設定').forEach(r => { 設定[r['鍵']] = r['值']; });

  // --- 里程碑：拆成前端的 goals 與 projects ---
  const 里程碑 = readSheet_('里程碑');
  const goals = [], projects = [];
  里程碑.forEach(r => {
    const item = {
      id:       r['ID'],
      name:     r['任務名稱'],
      category: r['類別'] || '',
      priority: r['優先級'] || '',
      date:     toDateStr_(r['執行日期']),
      pct:      Number(r['進度']) || 0,
      done:     r['完成'] === true || r['完成'] === 'TRUE' || r['完成'] === '是',
      note:     r['備註'] || '',
    };
    if (item.category === '專案') projects.push(item);
    else goals.push(item);
  });

  // --- 待辦 ---
  const todos = readSheet_('待辦').map(r => ({
    id:   r['ID'],
    text: r['項目'],
    done: r['完成'] === true || r['完成'] === 'TRUE' || r['完成'] === '是',
    priority: r['優先級'] || '',
    due:      toDateStr_(r['截止日']),
    project:  r['所屬專案'] || '',
    note:     r['備註'] || '',
    created:  toDateStr_(r['建立日期']),
  }));

  // --- 隨手記（新的在前）---
  const notes = readSheet_('隨手記')
    .sort((a, b) => String(b['時間']).localeCompare(String(a['時間'])))
    .map(r => ({ id: r['ID'], text: r['內容'], time: String(r['時間']) }));

  // --- 行事曆事件：轉成 {"2026-08-09": ["事件A","事件B"]} ---
  const events = {};
  readSheet_('行事曆事件').forEach(r => {
    const key = toDateStr_(r['日期']);
    if (!key) return;
    (events[key] = events[key] || []).push(String(r['事件']));
  });

  return {
    quote:     設定.quote || '把疑惑說出來，答案通常就在對話裡。',
    netAsset:  設定.netAsset === '' || 設定.netAsset === undefined ? null : Number(設定.netAsset),
    showAsset: String(設定.showAsset) === 'true',
    goals, projects, todos, notes, events,
    gcal: readGcal_(),        // Google Calendar 行程（唯讀）
    類別選項, 優先級選項,
  };
}

/* ============================================================
   儲存：前端 DB 格式 → 寫回 Sheets
   採全量覆寫。個人資料量小（數十筆），這樣最不容易出錯。
   ============================================================ */
function saveDB_(db) {
  // --- 設定 ---
  writeSheet_('設定', [
    { 鍵: 'quote',     值: db.quote || '' },
    { 鍵: 'netAsset',  值: (db.netAsset === null || db.netAsset === undefined) ? '' : db.netAsset },
    { 鍵: 'showAsset', 值: db.showAsset ? 'true' : 'false' },
  ]);

  // --- 里程碑（goals + projects 合併回同一張表）---
  const 里程碑列 = [];
  (db.goals || []).forEach(g => {
    里程碑列.push({
      ID: g.id || newId_(),
      任務名稱: g.name,
      類別: g.category || '體驗',
      優先級: g.priority || '☕ Low (想做)',
      執行日期: g.date || '',
      進度: g.pct || 0,
      完成: !!g.done,
      備註: g.note || '',
    });
  });
  (db.projects || []).forEach(p => {
    里程碑列.push({
      ID: p.id || newId_(),
      任務名稱: p.name,
      類別: '專案',
      優先級: p.priority || '⚠️ Medium (應做)',
      執行日期: p.date || '',
      進度: p.pct || 0,
      完成: !!p.done,
      備註: p.note || '',
    });
  });
  writeSheet_('里程碑', 里程碑列);

  // --- 待辦 ---
  writeSheet_('待辦', (db.todos || []).map(t => ({
    ID: t.id || newId_(),
    項目: t.text,
    完成: !!t.done,
    建立日期: t.created || toDateStr_(new Date()),
    優先級: t.priority || '',
    截止日: t.due || '',
    所屬專案: t.project || '',
    備註: t.note || '',
  })));

  // --- 隨手記 ---
  writeSheet_('隨手記', (db.notes || []).map(n => ({
    ID: n.id || newId_(),
    時間: n.time || new Date().toISOString(),
    內容: typeof n === 'string' ? n : n.text,
  })));

  // --- 行事曆事件（物件攤平成列）---
  const 事件列 = [];
  Object.keys(db.events || {}).forEach(date => {
    (db.events[date] || []).forEach(ev => {
      事件列.push({ ID: newId_(), 日期: date, 事件: ev });
    });
  });
  writeSheet_('行事曆事件', 事件列);
}

/* ============================================================
   HTTP 進入點
   ============================================================ */
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** 讀取：GET ?token=xxx */
function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    const token = getToken_();
    if (!token || p.token !== token) return json_({ ok: false, error: 'token 不正確' });
    return json_({ ok: true, data: buildDB_() });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/**
 * 寫入：POST，body 為 JSON 字串 {token, data}
 * 前端會用 Content-Type: text/plain 送出，
 * 這樣瀏覽器才不會觸發 CORS 預檢請求（Apps Script 不支援預檢）。
 */
function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const token = getToken_();
    if (!token || body.token !== token) return json_({ ok: false, error: 'token 不正確' });

    // 用鎖避免手機與電腦同時寫入造成互相覆蓋
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      saveDB_(body.data || {});
    } finally {
      lock.releaseLock();
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}
