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
