# IRS 183-Day & Visa Clock (`us-183-test`)

A 100% local, offline-ready U.S. tax and visa day counter for iPhone, iPad, Android, and desktop browsers — [Launch Web App](https://peterkuo.github.io/us-183-test/) · [TaiOne Web Apps Directory](https://peterkuo.github.io/webApps/)

> **Region scope:** United States (`US`, Category A region-specific legal/tax rules).
> **Disclaimer:** Local calculation for informational reference only — not formal tax, immigration, or legal advice.

## Features

- **IRS 183-Day Substantial Presence Test (26 U.S.C. § 7701(b)(3)):**
  - Exact weighted calculation in sixths (`1 × Current Year + 1/3 × Prior Year + 1/6 × Two Years Ago >= 183`, with 31-day testing-year floor).
  - Supports **Passport Stays (Entry & Exit dates)** with automatic year splitting, inclusive arrival/departure day counting (IRS Pub. 519), and overlap merging — or direct manual day entry.
  - Per-year **F-1 / J-1 Exempt Year** toggles (26 U.S.C. § 7701(b)(5) 5-calendar-year student exemption) and remaining safe-days calculation.
- **OPT 90-Day / STEM 150-Day Unemployment Cap (8 C.F.R. § 214.2(f)(10)(ii)(E)):**
  - Tracks cumulative unemployed calendar days between EAD start and evaluation date, deducting merged employment periods and projecting the exact cap exhaustion date.
- **H-1B 60-Day Grace Period Countdown (8 C.F.R. § 214.1(l)(2)):**
  - Counts down up to 60 consecutive calendar days after cessation of employment, automatically capped at the **I-94 expiration date** if earlier, with Day 1 / Day 45 / Final Day milestones.
- **Privacy & Offline Use:**
  - All passport, EAD, and employment dates stay strictly in browser `localStorage`. Zero server uploads, zero external runtime CDNs.
  - Download a standalone `offline.html` copy anytime via **? → Download offline HTML** (or `Ctrl+S` / `⌘S`).

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/us-183-test/`. The request excludes URL parameters, fragments, user input, and dates. Local previews, offline launches, and downloaded files skip counting.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

And from `../webapp-kit`:

```sh
node tools/stability-lint.mjs us-183-test
node tools/stability-smoke.mjs us-183-test
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
