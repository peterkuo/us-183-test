# LAW-SPEC: US IRS Substantial Presence Test (183-Day Weighted Formula) (`us-183-test`)

## 1. Metadata & Effective Window
- **App Slug**: `us-183-test`
- **Jurisdiction**: United States (US — Internal Revenue Service / IRS)
- **Statute / Scheme**: IRC Sec. 7701(b)(3) — Substantial Presence Test (31-Day Current-Year Minimum & 183-Day 3-Year Weighted Formula: 1× Current + 1/3 Prior + 1/6 Second Prior)
- **Active Law Window**: `2026-01-01` to `2026-12-31`
- **Review Due (`reviewDue`)**: `2027-01-15`
- **Currency & Rounding**: Calendar days (exact rational weighted sum).
- **R0 Status**: `R0-VERIFIED`

## 2. Official Primary Sources
| ID | Authority | Document / Page | Official URL |
|---|---|---|---|
| S1 | Internal Revenue Service (IRS) | Substantial Presence Test — 31-Day Minimum & 183-Day 3-Year Weighted Formula (1 + 1/3 + 1/6) | https://www.irs.gov/individuals/international-taxpayers/substantial-presence-test |
| S2 | Internal Revenue Service (IRS) | Publication 519 — U.S. Tax Guide for Aliens (Exempt Individuals & Closer Connection Exception Form 8840) | https://www.irs.gov/publications/p519 |

## 3. Statutory Parameters, Rules & Exact Formula

### 3.1 Input Fields & Cross-Field Guards
| Field | Type | Range / Enum | Default | Guard / Validation Rule |
|---|---|---|---|---|
| `daysCurrentYear` | integer | `0..366` | `120` | Non-exempt physical presence days in the US during the current calendar year (`>= 31` required). |
| `daysPriorYear1` | integer | `0..366` | `120` | Non-exempt physical presence days in the US during the 1st preceding year (weighted `1/3`). |
| `daysPriorYear2` | integer | `0..366` | `120` | Non-exempt physical presence days in the US during the 2nd preceding year (weighted `1/6`). |

### 3.2 Core Statutory Constants (IRC Sec. 7701(b)(3), S1, S2)
1. **Current-Year Floor**: Must have **`daysCurrentYear >= 31`**.
2. **3-Year Weighted Sum**: `weightedDays = daysCurrentYear + (daysPriorYear1 / 3) + (daysPriorYear2 / 6)`.
3. **Residency Determination**: Meets Substantial Presence Test (US tax resident alien) iff `daysCurrentYear >= 31` AND `weightedDays >= 183`.

### 3.3 Exact Calculation Algorithm
```text
weightedDays = daysCurrentYear + (daysPriorYear1 / 3) + (daysPriorYear2 / 6)
meetsSpt = (daysCurrentYear >= 31) and (weightedDays >= 183)
```

## 4. Independent Ground-Truth Spot Checks (5 Cases)
1. **Case 1 (120 / 120 / 120 -> 120 + 40 + 20 = 180 < 183 -> Nonresident false)**: `daysCurrentYear=120, daysPriorYear1=120, daysPriorYear2=120, weightedDays=180, meetsSpt=false` (S1).
2. **Case 2 (123 / 120 / 120 -> 123 + 40 + 20 = 183 >= 183 -> Resident true)**: `daysCurrentYear=123, daysPriorYear1=120, daysPriorYear2=120, weightedDays=183, meetsSpt=true` (S1).
3. **Case 3 (30 / 365 / 365 -> weighted 212.5 >= 183, BUT current year 30 < 31 -> Nonresident false)**: `daysCurrentYear=30, daysPriorYear1=365, daysPriorYear2=365, meetsSpt=false` (S1).
4. **Case 4 (183 / 0 / 0 -> 183 >= 183 and >= 31 -> Resident true)**: `daysCurrentYear=183, daysPriorYear1=0, daysPriorYear2=0, weightedDays=183, meetsSpt=true` (S1).
5. **Case 5 (31 / 365 / 365 -> 31 + 121.67 + 60.83 = 213.5 >= 183 and >= 31 -> Resident true)**: `daysCurrentYear=31, daysPriorYear1=365, daysPriorYear2=365, meetsSpt=true` (S1).

## 5. Uncertainties & Open Questions
- None.

## 6. Change Verification Gate Log
| Date | Verified By | Status | Summary | Sources Checked |
|---|---|---|---|---|
| 2026-12-31 | codex-law-backfill | `verified-enacted-in-force` | Verified US IRS Substantial Presence Test (IRC Sec. 7701(b)(3): 31-day floor + 183-day weighted 1/1/3/1/6 formula) across 5 independent spot checks before runtime audit. | S1, S2 |
| 2026-12-31 | codex-law-backfill | `verified-enacted-in-force` | R0 read-only runtime audit confirmed MATCH across all 5 spot checks (app.js exact sixths arithmetic, >=31 day floor, >=183 weighted days for 2026); upgraded to R0-VERIFIED. | S1, S2 |
