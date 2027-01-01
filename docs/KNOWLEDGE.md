# us-183-test 專案知識庫

> 最後壓縮日期：2026-12-26
> 本檔為 `us-183-test` 專案專屬知識（隨專案 Git 保存）。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

### 專案願景與「為什麼要做」
- 為在美外籍人士、F-1/OPT 學生與 H-1B 工作者提供一個 100% 本機離線、零上傳且免登入的日曆天數計算工具，一次涵蓋 IRS 183 天實質居留測試、OPT 90/150 天失業上限與 H-1B 60 天寬限期倒數。

### 🏛️ 不可動憲法原則
- **地區限定分類**：本 App 屬 (A) 類硬地區限定（地區代碼 `US`），公開清單須標記 `data-region="US"`。
- **護照與日期零上傳**：所有護照出入境、EAD 與工作期間日期嚴格留在本機 `localStorage`，絕不上傳、不進 URL 分享參數、不進統計。
- **法律／稅務免責必備**：結果區與「？」說明頁須明示「僅供本機試算參考，非正式法律／稅務意見」及所依據法規與年度常數來源。

### 🗣️ 真人關鍵原話摘錄
- `2026-12-26`：「介面語系：僅提供目標地區英文（en，符合 US 當地拼字與術語，例如 en-US 美式英文），免硬翻 18 語 UI。注意：公開清單用的 tools/directory-names.json 仍須填齊 18 語系簡短名稱（並註明適用地區），讓公關 webApps 可直接批次收錄。」
- `2026-12-26`：「Exact IRS Substantial Presence Test weighted calculator (current + 1/3 prev + 1/6 two years ago) with F-1 exempt years, OPT 90-day unemployment cap, and H-1B 60-day grace period countdown. Passport dates stay strictly local.」

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

- `2026-12-26`｜SPT 分數精度與不進位規則｜IRS Pub. 519 規定 1/3 與 1/6 加權不可各自進位，182.833（1097/6）不達 183.00 門檻；程式改以「整數六分之一（sixths）」計算（`6*Y + 2*(Y-1) + (Y-2) >= 1098`），徹底消除浮點誤差。
- `2026-12-26`｜H-1B 60 天與 I-94 較早者為準｜依 8 C.F.R. § 214.1(l)(2)，寬限期為離職後 60 個連續日曆天「或 I-94 到期日」，取較短者；若僅算 +60 天容易誤導 I-94 即將到期的人，因此同時提供可選 I-94 到期上限欄位並標註提醒保留 1 天安全緩衝。
- `2026-12-26`｜Beta 單語與未來轉正｜目前僅提供 `en-US` UI 以符合 (A) 類 Beta 授權；未來若要移除 `Beta` 標記轉為正式版，需依 `languages.md` 補齊 18 語系 UI 並通過黑盒假人驗貨。

## ⭐ 第三層：核心決策與踩坑解法

### 關鍵決策
- `2026-12-26`｜日期運算一律採 `Date.UTC(y, m-1, d)`｜避免各國時區與美國夏令時間（DST）切換造成 23 小時／25 小時跨日少算 1 天。
- `2026-12-26`｜SPT 支援「護照區間」與「手動天數」雙軌｜有登錄該年出入境區間時自動合併重疊並鎖定顯示 Stay 總數；尚未輸入區間的年份可直接手填天數做 What-if 試算。

### 踩坑與解法
- `2026-12-26`｜`tools/history.mjs` 的 `fixedHTML` 嚴格檢查 `localStorage` 字樣｜任何非 `localStorage.getItem(`/`setItem(`/`removeItem(` 的 `localStorage` 出現（含註解、`.clear()`、`Object.keys(localStorage)`）都會讓歷史封存檢查失敗；`app.js` 已嚴格只用三種標準方法。

### 🚫 故意不做／已否決方案
- `2026-12-26`｜不將護照日期放進分享網址｜避免使用者誤把私人出入境紀錄分享出去，分享按鈕僅分享乾淨工具網址與摘要複製功能分開。

## 📥 第四層：近期討論收件區（待壓縮）

- `2027-01-01`｜A 軌 `calculator-kit` 同位取代（`v003`）｜核心 SPT/OPT/H-1B 法定算術已移入 `tools/calculator-kit/descriptor.json` 並編譯產出 16 份單庫獨立資產，`calc.js` 統一導出 `LAW_META`、`isLawReviewDue()` 與 `getLawBannerState()`（依 `America/New_York` 判定，逾 `reviewDue: 2027-01-15` 或 `historicalReference` 維持開放試算並顯示低調黃條）。`us-183-test.state.v1` 與 `localStorage.getItem/setItem/removeItem`-only 封存隔離完全保留；三方對拍 1,407/1,407 一致、10 筆獨立 Oracle 全過、雙向回退演練與 5/5 突變攔截全過、`stability-lint --strict` 由 0 err / 2 warn 歸零至 **0 err / 0 warn**。
