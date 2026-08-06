/* ============================================================
   finance.js — 理財摘要（淨資產，預設遮罩）
   ============================================================ */

function renderAsset(){
  const el = $("#netAsset");
  if(DB.netAsset == null){ el.textContent = "NT$ 尚未設定"; }
  else if(DB.showAsset){ el.textContent = "NT$ " + Number(DB.netAsset).toLocaleString("zh-TW"); }
  else{ el.textContent = "NT$ ●●●●●●"; }
}

function initFinance(){
  $("#eyeBtn").onclick = () => { DB.showAsset = !DB.showAsset; save(); renderAsset(); };

  $("#editAsset").onclick = () => {
    const r = $("#assetEditRow");
    r.style.display = r.style.display === "none" ? "flex" : "none";
    $("#assetInput").value = DB.netAsset ?? "";
  };

  $("#assetSave").onclick = () => {
    const v = $("#assetInput").value; if(v === "") return;
    DB.netAsset = +v; save(); renderAsset();
    $("#assetEditRow").style.display = "none";
  };
}
