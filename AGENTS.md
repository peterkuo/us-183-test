# us-183-test 專案規則

此為獨立的 GitHub Pages 純靜態 Web App（`us-183-test`｜IRS 183-Day & Visa Clock）。開工前先讀相鄰 `../webapp-kit/AGENTS.md` 及其共用章節（或本專案備援快照 `docs/WEBAPP-RULES.md`），並依序讀取 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`、`docs/RIGHTS.md`。

## 本專案特有定位與例外

- **地區限定分類（(A) 類硬法規／硬格式地區限定）**：
  - 地區代碼（ISO 3166-1 alpha-2）：`US`
  - 公開清單 `webApps` 標記：`data-region="US"`
  - 適用法規：美國聯邦稅法 Substantial Presence Test（26 U.S.C. § 7701(b)(3) / (b)(5)、IRS Pub. 519）、OPT 失業期上限（8 C.F.R. § 214.2(f)(10)(ii)(E)）與 H-1B 60 天寬限期（8 C.F.R. § 214.1(l)(2)）。
- **介面語系（Beta 期單語）**：
  - UI 僅提供美國當地英文（`en` / `en-US` 美式拼字與 IRS／USCIS 術語），不強迫 18 語 UI。
  - 公開清單用的 `tools/directory-names.json` 仍完整填齊 18 語系簡短名稱（並註明適用美國 `US`）。
- **發表標記**：
  - 依 `publishing.md` 採三位數版號（`version.js` 維持 `const RELEASE = 'v001';`），頂部版號與署名顯示為低調不可點擊純文字 `v001 · Beta by TaiOne`。
- **隱私與免責底線**：
  - 所有護照出入境日期、EAD 與工作期間嚴格保存於本機 `localStorage`，絕不上傳、不寫入 URL 參數或統計請求。
  - 歷史封存 `tools/history.mjs` 要求 `app.js` 僅得呼叫 `localStorage.getItem(` / `setItem(` / `removeItem(`，禁止其他 `localStorage` 字樣。
  - 結果區與「？」說明頁清楚標示「僅供本機試算參考，非正式法律／稅務意見」及法規／年度常數來源。
