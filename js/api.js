/* ============================================================
   api.js — 與 Apps Script 後端溝通
   ------------------------------------------------------------
   設計重點（給前端新手的說明）：

   1.「樂觀更新」：使用者按下按鈕時，畫面**立刻**更新，同時在背景把資料送出。
      因為 Apps Script 每次呼叫要 1～2 秒，若等它回來才更新畫面會很卡。

   2.「延遲送出」：連續操作（例如快速勾三個待辦）不會送三次，
      而是等 1 秒沒有新動作才送一次，減少呼叫次數（Apps Script 有每日配額）。

   3.「離線退路」：沒設定或連不上時，自動退回 localStorage，
      至少還能單機使用，不會整個壞掉。
   ============================================================ */

/* ---------- 設定來源 ----------
   1. config.local.js（本機開發用，檔案不進版控）
   2. 瀏覽器 localStorage（手機或其他裝置：在「雲端連線設定」貼一次即可）
   兩者都沒有 → 單機模式。 */
const CFG_KEY = 'lena-dashboard-config';
(function resolveConfig(){
  if(window.CONFIG && CONFIG.API_URL && CONFIG.TOKEN) return;   // 檔案優先
  try{
    const saved = JSON.parse(localStorage.getItem(CFG_KEY) || 'null');
    if(saved && saved.API_URL && saved.TOKEN) window.CONFIG = saved;
  }catch(e){}
})();

/** 「雲端連線設定」對話框（側欄按鈕開啟） */
function initCloudConfig(){
  const dlg = $('#cloudDlg'), btn = $('#cloudBtn');
  if(!dlg || !btn) return;

  btn.onclick = () => {
    $('#cfgUrl').value   = (window.CONFIG && CONFIG.API_URL) || '';
    $('#cfgToken').value = (window.CONFIG && CONFIG.TOKEN)   || '';
    dlg.showModal();
  };
  $('#cfgCancel').onclick = () => dlg.close();

  $('#cfgSave').onclick = () => {
    const url = $('#cfgUrl').value.trim(), token = $('#cfgToken').value.trim();
    if(!url || !token){ alert('兩個欄位都要填。'); return; }
    if(!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)){
      alert('網址格式看起來不對：應以 https://script.google.com/ 開頭、/exec 結尾。'); return;
    }
    localStorage.setItem(CFG_KEY, JSON.stringify({ API_URL: url, TOKEN: token }));
    location.reload();          // 重新載入，用新設定連線
  };

  $('#cfgClear').onclick = () => {
    localStorage.removeItem(CFG_KEY);
    location.reload();
  };
}

const API = {
  /** 是否已設定好後端 */
  ready(){
    return !!(window.CONFIG && window.CONFIG.API_URL && window.CONFIG.TOKEN);
  },

  /** 讀取整份資料 */
  async load(){
    const url = `${CONFIG.API_URL}?token=${encodeURIComponent(CONFIG.TOKEN)}`;
    const res = await fetch(url);
    if(!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if(!json.ok) throw new Error(json.error || '後端回報錯誤');
    return json.data;
  },

  /**
   * 寫入整份資料
   * 注意 Content-Type 用 text/plain：
   * 這是為了避開瀏覽器的 CORS 預檢請求（Apps Script 不支援預檢，
   * 用 application/json 會被擋下來）。
   */
  async save(data){
    const res = await fetch(CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token: CONFIG.TOKEN, data }),
    });
    if(!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if(!json.ok) throw new Error(json.error || '後端回報錯誤');
    return true;
  },
};

/* ---------- 連線狀態列 ---------- */
const Status = {
  el: null,
  init(){
    this.el = document.createElement('div');
    this.el.id = 'syncStatus';
    document.body.appendChild(this.el);
  },
  show(text, type){        // type: syncing | ok | error | local
    if(!this.el) return;
    this.el.textContent = text;
    this.el.className = 'on ' + (type || '');
    if(type === 'ok'){
      clearTimeout(this._t);
      this._t = setTimeout(() => this.el.classList.remove('on'), 1600);
    }
  },
};
