# us-183-test 專案交接

## 目標與使用情境

- 專案名稱：`us-183-test`（IRS 183-Day & Visa Clock），目前版本 `v001 · Beta`。
- **地區限定分類**：(A) 類硬法規／硬格式地區限定，地區代碼 `US`，公開清單應標記 `data-region="US"`。
- 核心情境：協助在美外籍人士／留學生／工作簽證持有人於本機離線試算：(1) IRS 183 天實質居留測試（含 F-1 免稅年、31 天最低天數門檻、護照出入境自動拆年去重與剩餘安全天數）、(2) OPT 90 天（及 STEM 150 天）累積失業上限、(3) H-1B 60 天寬限期（自動與 I-94 到期日取較早者）。
- **主要裝置與操作**：全裝置通用（行動裝置單手操作優先，電腦鍵盤與滑鼠亦可完整操作）；頂部採 3 分頁切換（183-Day SPT / OPT 90-Day / H-1B 60-Day），無需外部網路或登入。

## 使用者已確認的偏好、專案例外及原因

- **UI 單語例外（(A) 類 Beta 期）**：使用者指定介面僅提供目標地區美式英文（`en` / `en-US`），免硬翻 18 語 UI；公開清單 `tools/directory-names.json` 則完整填齊 18 語系簡短名稱並註明適用美國（`US`）。
- **發表標記**：標記為 `v001 · Beta`（`version.js` 維持 `const RELEASE = 'v001';`，頁首顯示 `v001 · Beta by TaiOne`）。
- **隱私與分享（R053）**：主畫面提供「Copy Calculation Summary」與「Reset Data（含 4 秒 Undo Toast）」；工具連結分享（`#shareTool`）置於「？」說明頁頂端，只分享乾淨網址，絕不將任何護照或工作日期編進網址或統計。

## 檔案分工、資料保存、版本與快取機制

- **目前版本**：`v003 · Beta`（已完成 A 軌 `calculator-kit` 同位取代換代，`v003` 待推送發布；`origin/main` 原為 `v002` commit `dc67d25`）。

## 檔案分工、資料保存、版本與快取機制
- 入口與程式：`index.html`、`style.css`、`calc-kit.js`、`calc-descriptor.js`、`calc.js`、`app.js`、`locales.js`、`site.js`、`download.js`、`versions.js`、`version.js`、`sw.js`、`manifest.webmanifest`。
- `calculator-kit` 描述檔與驗證資產：`tools/calculator-kit/descriptor.json`、`tools/calculator-kit/calculator-kit.lock.json`、`tools/calculator-kit/calc-kit.css`、`tools/calculator-kit/runtime/*`、`tools/oracles/index.json`（10 筆獨立 Oracle + R230 探針）、`tools/batch-profile.json`、`tools/batch-probes.mjs`。
- 資料保存：僅存於本機 `localStorage`（鍵名 `us-183-test.state.v1`，含 `schemaVersion: 1` 與損毀 JSON 容錯降級）。
- 離線與歷史：`tools/prepare-preview.mjs` 編版並重建 `offline.html`；`tools/history.mjs` 封存舊版時會執行 `localStorage` 隔離正則檢查，因此 `app.js` 僅使用 `localStorage.getItem/setItem/removeItem`。

## 單檔離線版產生與驗收、授權和素材來源

- 執行 `node tools/icons.mjs` 產生自繪幾何時鐘日曆圖示（`icons/app-180.png`、`192.png`、`512.png`）；執行 `node tools/prepare-preview.mjs` 產生 `offline.html`。
- 全數採用系統字型與原生內嵌 SVG，無外部執行期 CDN，MIT 授權（TaiOne）。

## 本次更新的通用偏好與範本同步狀態

- 2026-12-26：自 `webapp-kit` 最新範本建立，對齊 `TASTE.md`（無 emoji 按鈕、等寬 `tabular-nums` 防抖動、Top Layer `popover="manual"` `#toast`、R099 4 秒 Undo、R042 `by TaiOne` 純文字署名、意見許願箱 `#feedback` 連結）。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態

- **本機共用清單 (`catalog.local`)**：已執行 `node tools/catalog.mjs --add us-183-test "IRS 183-Day & Visa Clock"` 登記，並於收尾前執行 `--refresh`。
- **公開目錄 (`webApps`)**：已透過 `node tools/publish-app.mjs us-183-test --publish --queue` 投遞至 `directory_queue`（佇列 id `182`，`status: "pending"`，標註 `(A)` 類硬地區限定 `data-region="US"`），待 `webApps` 專屬窗口執行 `directory-queue.mjs flush` 批次收錄並加上 `data-region="US"`。

## 本機預覽、測試、建置及發布指令

```powershell
# 1. 產生圖示、預備預覽與單檔離線版
node tools/icons.mjs
node tools/prepare-preview.mjs

# 2. 專案與共用庫靜態／無頭瀏覽器驗收
node --test tools/verify.mjs
Set-Location ..\webapp-kit
node tools/stability-lint.mjs us-183-test
node tools/stability-smoke.mjs us-183-test
```

## GitHub 儲存庫、分支、Pages 來源、正式網址

- 公開儲存庫：`https://github.com/peterkuo/us-183-test`（`main` 分支根目錄啟用 GitHub Pages，HTTPS forced）
- 正式網址：`https://peterkuo.github.io/us-183-test/`
- 已確認部署：commit `cb04b4c0dbf03d82184803f75727564aed4ca764`，deployment id `8855292688`，`state: "success"`（`pages/builds/latest`: `status: "built"`）。

## 如何查核線上版本與本機待發布內容

- **本機目前版本**：`v003`（畫面顯示 `v003 · Beta by TaiOne`，`origin/main` 基準為 `v002`）。
- **遠端對齊**：待本輪 `git commit & push origin main` 完成後，以 `git rev-parse HEAD` 與 `git ls-remote origin refs/heads/main` 核對。

## 統計、搜尋驗證及索引狀態

- GoatCounter 端點：`https://taione.goatcounter.com/count`（僅正式站 `https://peterkuo.github.io/us-183-test/` 頂層線上開啟時送出固定路徑 `/us-183-test/`，不帶任何日期或個人輸入）。

## 已測項目與結果、實機待測項目

- **自動化靜態與單元驗收**：`node --test tools/verify.mjs` 20/20 PASS（含 IRS Pub. 519 六分之一精確運算、182.833 不進位、31 天最低門檻、F-1 免稅年、OPT 90d/150d、H-1B 60d + I-94 上限、離線單檔 CSP／授權檢查、GoatCounter 隱私隔離與無孤兒控件）；`node tools/stability-lint.mjs us-183-test --strict` 0 error / 0 warn。
- **無頭瀏覽器煙霧與互動實測**：`node tools/stability-smoke.mjs us-183-test` 5/5 gates PASS；另以 headless Edge CDP 於桌面 `1280×800` 與手機 `390×844` 驗證 3 分頁零水平溢位、全可見按鈕／輸入框 `elementFromPoint` 中心點可達且手機觸控尺寸 ≥ 44×44px、Sample 載入、`localStorage` 重整持久化、Reset + 4 秒 Undo Toast 還原、`?` 說明彈窗與 `file://offline.html` 離線單檔互動均正常。
- **待實機驗證**：iPhone / iPad Safari 與 Android Chrome「加入主畫面」獨立視窗、實體裝置鍵盤輸入體驗。

## 已知限制與下一步

- 本工具採靜態前端公式試算，僅供參考，不構成正式稅務或移民法律建議；特殊情況（如 Form 8840 Closer Connection、Dual-Status 年、F-1 超過 5 年後之實質居留認定、STEM OPT 失業細節、H-1B 轉身分或 I-94 錯誤）須洽專業人士確認。
- 目前本機 `gh` OAuth Token 含 `repo` 權限但無 `workflow` scope，為免 `git push` 遭拒，首版未推送 `.github/workflows/verify.yml`（不影響 Pages 部署與本機驗收；日後若需雲端 CI 可於 GitHub 網頁或補 `workflow` scope 後加入）。
- 未來由 `Beta` 轉正式版前，須依 `languages.md` 補齊 18 語系 UI 並通過 5 角色黑盒假人驗貨（`PERSONA-QA.md`）。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。

## v003 本機候選

phase6 wave3 US-183-TEST-P2-001 年天數超限未提示 local_candidate、US-183-TEST-P3-001 說明缺少作品目錄入口 local_candidate。Chrome 與離線版原例、邊界及恢復紀錄見 _codex-review/lifecycle-20261229/phase6/wave3/T4/us-183-test.json。未提交、發布或獨立驗收。

## v003 A 軌 `calculator-kit` 同位取代驗收（2027-01-01）

- **R0 法規確認**：`node tools/check-law-spec.mjs us-183-test --require-r0-verified` → PASS（`R0-VERIFIED`，S1/S2 雙來源、5 筆獨立抽查）。
- **Parity Matrix（零功能閹割）**：承接並保留全部既有功能與未提交 `v003` 改進：SPT 整數六分之一精算、31 天最低門檻、2024–2027 測試年與閏年上限、安全天數與 Form 8840 提示、F-1/J-1 免稅年、護照出入境拆年去重合併與 Undo、手動超限提示（`0–365 → 365`）、OPT 90d/150d 與工作期間扣除、H-1B 60d + I-94 較早上限與里程碑、`copyWithSelection` 複製備援、`#moreApps` 與 `#shareTool` 隔離、`data-region="US"`。
- **架構換代**：核心法定算術 100% 移入 `tools/calculator-kit/descriptor.json` DAG，編譯產出 16 份單庫獨立資產（`calc-kit.js` / `calc-descriptor.js` / `calculator-kit.lock.json` / `runtime/*` / `batch-profile.json` / `batch-probes.mjs`），`calc.js` 統一導出 `LAW_META`、`isLawReviewDue()` 與 `getLawBannerState()`（保留 `us-183-test.state.v1` 與僅呼叫 `localStorage.getItem/setItem/removeItem` 之封存隔離）。
- **桌機雙欄與 UX 微調**：`min-width: 900px` 雙欄一屏排版、精簡 3 年輸入框寬度、`#toastUndo` 補滿 `44px` 熱區、切分頁／開說明頁自動收合非 Undo 提示、補上 `#lawExpiryBanner`（依 `America/New_York` 判定，維持開放試算）與免責區規則追蹤碼。
- **自動化驗收全綠**：
  - `node --test tools/verify.mjs`：20/20 PASS（含 `LAW_META` / `reviewDue` 與狀態保留測試）。
  - `node tools/verify-calc-app.mjs us-183-test --require-law-spec --smoke`：`ok: true`（`oracleCount: 10`, `r230Checks: 7`, `stability-lint --strict` 0 error / 0 warn, `stability-smoke` 8/8 gates）。
  - 三方對拍（`HEAD:app.js` × 新 `calc.js` × 獨立 Oracle）：**1,407 / 1,407 全數吻合**（0 regressions / 0 unresolved / 0 bothWrong），4,221 項不變量全過，雙向回退演練（v1 → 升級增改 → 回退再新增 → 重升）PASS、損毀 JSON 原鍵保留 PASS、5/5 雙向突變測試攔截 PASS。
- **雙端 Chrome 截圖與評審團 2.1 自評**：桌機 `1280×800`（`headerH: 44px`, `scrollH: 816px`, `ovX: false`, `tinyButtons: []`, `occludedControls: []`）與手機 `390×844`（`headerH: 44px`, `ovX: false`, `tinyButtons: []`, `occludedControls: []`）＋ `file://offline.html` 零 console 錯誤；**自評 93 / 100（0 P0 / 0 P1，含 R203 最短路徑）**。
- **待實機與轉正項目**：iPhone/iPad Safari 與 Android Chrome 加入主畫面、摘 `Beta` 前 18 語 UI 與黑盒假人驗貨。

## 本機交接

phase9 T4 v003 本機靜態增量。0 錯誤、12 警告 → 0 錯誤、2 警告。LAW_META、複核期限缺完整適用起訖、原始複核日及官方依據，兩項保留待查。 Chrome 桌機與手機尺寸、網頁與離線證據見 _codex-review/lifecycle-20261229/phase9/T4/us-183-test.json。未提交、發布或獨立驗收。
