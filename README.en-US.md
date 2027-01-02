<div align="center">

<img src="icon.png" width="88" alt="Lv Speed Switch Logo" />

# Lv Speed Switch (小驴雷切)

**Local-First Unified Switcher & Work-Context Platform for SiYuan Note**

3-Layer Penetration Switcher · 102-Snippet Lab (76 Official + 26 Community) & Style Settings · Intelligent Floating Action Button

[![Version](https://img.shields.io/badge/version-2027.1.1-blue)](./plugin.json) [![License: MIT](https://img.shields.io/badge/license-MIT-green)](./LICENSE) [![SiYuan](https://img.shields.io/badge/SiYuan-%3E%3D%203.8.4-brightgreen)](https://b3log.org/siyuan) [![Docs](https://img.shields.io/badge/Docs-docs.68298100.xyz-5e59cb)](https://docs.68298100.xyz/10-雷切/10.1-雷切-介绍篇)

> **Latest stable release: v2027.1.1 (2027-01-02)** · [📖 Official Docs](https://docs.68298100.xyz/10-雷切/10.1-雷切-介绍篇) · [中文文档](./README.md) · [Changelog](./CHANGELOG.md)<br>
> Minimum Supported Host Version: **SiYuan Note v3.8.4+** (Desktop, Sidebar Dock & Mobile)

<br/>

<img src="preview.png" alt="Lv Speed Switch Interface Preview" width="880" />

</div>

---

## What's New In v2027.1.1 (2027-01-02)

> Follows the previous release. This 2027.1.1 close-out release for Lv Speed Switch integrates the `lv-boundary-schema` compat-read gate with real historical snapshots (PR #146), syncs the kit #109 T-W3-13 PR2 projection (host-readonly + bounded-log, PR #145), ratchets the bundle budget down based on measured sizes (PR #144), and writes back the v2027.1.0 Release sidecar and readiness docs (PR #143). Application semantics, user Markdown and data, managed lv-kit files themselves, pins, budget thresholds and existing English key semantics are unchanged; the tracked `package.zip.sha256` keeps the v2027.1.0 official sidecar and release artifacts follow the actual `v2027.1.1` tag CI Release.

- **Compat-read gate and real historical snapshots (PR #146)**: adds `src/compat-read-gate.ts`, with compat migration for floating-ball v0 and document-sets v0 and v1-only config pack; unknown/future/invalid versions fail closed via kit #99 and pass the original payload to an isolation callback; wired into `floating-ball-settings-model` / `document-sets` / `config-pack-model` / `storage-sync` / `storage-migration` / `settings-sections` load and import paths; adds 7 real historical snapshot fixtures and 14 gate tests in `tests/compat-read-gate.test.cjs`.
- **2027.1.1 kit projection (PR #145)**: kit #109 syncs the root T-W3-13 PR2 projection (host-readonly + bounded-log), with `.lv-kit.lock.json` hashes synced (managed files not hand-edited).
- **Bundle budget ratchet (PR #144)**: the gzip ratchet baseline moves 388,340→349,301 B (new ratchet 356,287 B) and the archive budget is set to 1,382,400 B (1,350 KiB) based on measurements, still strictly below the v2027.1.0 release baseline; this version-bump PR makes no further budget changes.
- **Release docs write-back (PR #143)**: the tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned to the actual v2027.1.0 Release assets (release id 506662724); this bump keeps that official sidecar unchanged.
- **Measured sizes (full build, UTC)**: `dist/index.js` about 1.21 MB raw (1,205,324 B) / ~353 KB gzip (353,263 B, within budget); `package.zip` about 1.38 MB (within the 1,382,400 B archive budget; exact snapshot in `docs/release-readiness.md`); budget thresholds, pins, release manifest, lv-kit managed files and sidecar unchanged.
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2027.1.1`; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check`, `check:i18n`, `repro:audit`, `current-status:audit`, `release:audit`, `check-redlines` and UI regression results are recorded in `docs/CURRENT-STATUS.md`; release artifacts follow the actual `v2027.1.1` tag CI Release.
<details>
<summary>View Previous Release Highlights · 📜 Historical Release Notes Summary (click to expand / collapse)</summary>

- **v2027.1.0 (2027-01-01)**: the unified 2027.1.0 release for Lv Speed Switch — first-batch four primitives and B8 bridge fail-closed projection, kit #99/#100/#102 projections, the 70/70 JS-to-TypeScript migration, the T-W4-07 PR4 shared kernel endpoint contract, and the `!important` baseline 6,697/138 sync.
- **v2026.12.75 (2027-01-01)**: 12.75 fixes release (B7 icon attribute injection and B4 concurrent Gist secret writes) plus the 12.75 Stage B lv-kit projection (safe unload flush, batch-write i18n/undo validation and error-body timeout handling).
- **v2026.12.74 (2027-01-01)**: WP2 Stage B shared kit sync (lv-ui light muted contrast deepened to `#26262eb0`; lv-notice-kit small notice typography unified to 12px; `wp2-whitelist` cleared to the remaining 4 approved exceptions).
- **v2026.12.73 (2027-01-01)**: re-release fixing the Release archive layout check (disables `verify-archive-layout`, same stance as home; v2026.12.72 tag kept and not reused).
- **v2026.12.72 (2027-01-01)**: unified 12.72 release (T-W2-16 fetch timeouts and lv-http/lv-ial, T-W2-17 wave2 thin adapters, T-W4-02 5 shared test shards, WP2 cleanup, readiness/sidecar separation); tag kept and not reused, Release failed the archive layout gate and is re-shipped in 12.73.

- **v2026.12.71 (2026-12-31)**: Stage B lv-kit `4dd62d07` sync (generated=45, 55 sharedSlots keys) and 12.71 unified release close-out.

- **v2026.12.70 (2026-12-31)**: Daily chunk, Stage B 7bee932a and shared 12.70 baseline.
- **v2026.12.69 (2026-12-31)**: Path C main-bundle slimming (lazy lv-ai-gate chunk) and 12.69 Stage B base sync.
- **v2026.12.68 (2026-12-31)**: Chunk export isolation, Doctor result card contrast and Stage B base sync.
- **v2026.12.67 (2026-12-31)**: Settings accessibility, real version injection and runtime injection dedupe.
- **v2026.12.66 (2026-12-30)**: Microkernel shim canary and Stage B lv-kit compass settings Doctor sync.
- **v2026.12.65 (2026-12-30)**: Stage B lv-kit compass quick-action dock restoration and release close-out.
- **v2026.12.64 (2026-12-30)**: Wave 4 mobile 44px audit tuning and Stage B lv-kit 44px base sync.
- **v2026.12.62 (2026-12-30)**: Wave 4 Stage B lv-kit base, standard CalVer lastDay zip mtime and toolchain convergence.
- **v2026.12.61 (2026-12-30)**: Wave 3 Stage B shared base sync and 30th-day zip mtime anchor.
- **v2026.12.60 (2026-12-30)**: Wave 2 T-W2-10 navigation MRU/batched rendering and explicit E2E skip; Stage B 36-entry shared base (6 new core primitives) and CI/release metadata; T-W2-16 shared IME guard unification.
- **v2026.12.57 (2026-12-29)**: T-W1-07 lazy `lv-ai-router` / `mobile-switcher-ui` chunks and single budget source; T-W1-12 tiered local storage and sync throttling; lv-kit and `check-redlines` sync.

- **v2026.12.56 (2026-12-29)**: accessibility close-out AXE-SW-01/02/03 — localized `aria-label` and `aria-pressed` for the 9 built-in dock icon buttons, accessible names on the switcher dialog root/container, and visible-text-aligned names for the document-tree rail, sort trigger and group headers; zero new features; budget JSON, test gates and existing English key semantics unchanged.
- **v2026.12.54 (2026-12-28)**: Dependabot #38 dependency upgrade adaptation and floating-ball focus regression fix — upgrades seven devDependencies (@playwright/test 1.66.1 / jsdom 30.1.3 / sass 1.109.0 / sass-loader 17.2.0 / tslib 2.9.1 / webpack 5.114.4 / webpack-cli 7.3.4); blurs the active element before hiding the floating-ball panel so focus is returned after close/outside click/Esc; behavior semantics, budget JSON, test gates and existing English key semantics unchanged.
- **v2026.12.53 (2026-12-28)**: Grouped sparse cards fix and narrow wide-card fallback (hotfix) — grouped grids collapse explicit columns to the actual card count, and narrow wide cards degrade to a vertical layout at ≤320px (1 column) / ≤620px (2 columns) with wrapping meta so titles, paths and badges stay readable; wide-screen appearance, ungrouped explicit columns and mobile stay unchanged; behavior semantics, budget JSON and test gates unchanged.
- **v2026.12.51 (2026-12-28)**: M-Speed mobile polish (no auto keyboard popup in the mobile switcher, 100px search clear-button avoidance, document-tree search icon inset and focus/thumbnail contract), remaining 8 bare Chinese literals zeroed (8→0), and shared `lv-kernel-mcp` union `schema.type` validation plus `lv-kit` 548af397 hardening; budget JSON and test gates unchanged.
- **v2026.12.48 (2026-12-27)**: UI modernization pilot (single-color primary indicator bar and hairline shadow instead of neon gradients/glow, semantic tokens for fallback/hard-coded dark colors, redundant backdrop-filter removed from opaque size/sort menus), 6.5px vertical gap fix between the switcher topbar pill and search box, and shared lv-kit T0 sync (real-time `getDoc()` slimming and kernel MCP wrapper); behavior semantics, budget JSON, test gates and existing English key semantics unchanged.
- **v2026.12.43 (2026-12-25)**: Wave 1 core UX for Lv Speed Switch — splitter drag cancel protection and narrow-window shrinking, NFKC-normalized search and cross-tab find, and keyboard modifier handling; budget JSON and test gates unchanged.
- **v2026.12.42 (2026-12-25)**: maintenance patch (8-repo unified): version sync plus release-doc correction, no user-facing feature changes; README stays byte-identical to the release package.
- **v2026.12.41 (2026-12-25)**: Wave1 budget slimming: lazy `settings-sections.js` chunk for settings sections (main entry raw 1,377,842→1,287,965 B / gzip 395,003→372,583 B) with a bilingual failure notice and retry.
- **v2026.12.40 (2026-12-24)**: UI detail polish P0/P1: layout-size badge z-index local token 1340, floating-ball more tabs/pin and settings search/chips 44px/16px mobile touch, narrow settings wrap/shrink, 640px tab breakpoint with edge fade, splitter keyboard reset with aria-valuetext; constants, contract tests and readiness synced; budget JSON unchanged.
- **v2026.12.39 (2026-12-24)**: Switcher three-column drag layout with persisted widths, keyboard adjustment, double-click reset and narrow rail folding; 1/2/3 visual and fullscreen-exit fixes; English confirm/cancel i18n; batch-close confirmation with whole-batch undo; focus search and first-card live announcement; version/readiness synced, budget JSON unchanged.
- **v2026.12.38 (2026-12-24)**: Experience first batch: single-owner 1–9 digit badges in search state, unified search keyboard contract and explicit empty-state buttons, README default hotkey corrected to `Alt/Option + Shift + R`; version metadata and readiness snapshot synced, budget JSON unchanged.
- **v2026.12.37 (2026-12-23)**: Shared AI security fixes and WP-11 legacy zero: 4 AI security fixes, all 8 legacy chunks rebuilt deterministically from TS, B-01 capture security fix and focus-trap fix, and `release.yml` switched to the organization's reusable-plugin-release template.
- **v2026.12.36 (2026-12-22)**: Shared-base batch 0 security hotfix and release gates: vault cross-year backup / shard fail-closed / quarantine, reconcile batches, Block Assistant / Compass / AI hardening, silent notice archiving; this repo syncs `lv-kit-*` / `src/libs/lv-*` and rebuilds artifacts; user Markdown, budget JSON and existing English key semantics unchanged.

- **v2026.12.34 (2026-12-21)**: Experience close-out batch: AA contrast for apple/paper skins, dead-token removal, i18n AST scan with decrease-only baseline (1093→1071), accessible card icon hints and readiness snapshot script.
- **v2026.12.33 (2026-12-20)**: Mobile Space & Density Spec v1 batch 1: settings tab bar 46px, status row 44px, document-set form 200→96px, guide collapsed by default on phones via native details/summary while staying expanded on desktop, with 1440 desktop regression.
- **v2026.12.32 (2026-12-20)**: Synced shared KIT P1 and follow-up batch (KIT-09/10/11/04/05); approved production module-graph ceiling 146→148 and aligned readiness/release fixtures.
- **v2026.12.31 (2026-12-20)**: Synced KIT-02 lossless snapshot/DR; SS-02 closed out user-visible Chinese into 39 bilingual keys (1479→1518 keys) with i18n regressions.
- **v2026.12.30 (2026-12-20)**: Second UI walkthrough: separated mobile switcher card meta from the bottom action row and unified toolbar buttons; shared kit B overlays and 44px hit areas; repo-wide 12px font floor; Terser excludes `lv-kit-*.js`.
- **v2026.12.29 (2026-12-19)**: Switcher middle surface and adaptive preview rail; dynamic overlay governance; Q-01 favorite/history/FAB/snippet layer token convergence; mobile 12px and coarse-pointer 44px; contract fixture refreshed to 3.9.0 and read-only Linux zip preflight.
- **v2026.12.28 (2026-12-18)**: Synced shared K-01/K-02 (notice-kit slimming, Compass lazy capture chunk, backup/restore moved into vault) and updated high-fidelity contract fixtures.
- **v2026.12.22 (2026-12-17)**: SL-B1 hides empty state during queries, SL-B2 key targets ≥44px, SL-B5 wide-card path summary, SL-B4 smoke contract alignment; first result no longer covered by the bottom bar.
- **v2026.12.21 (2026-12-17)**: Compass `compass-search` relay with current query; sync churn fixes; mobile home UI fixes; shared safe-confirm/notice/settings/recovery/AI/block-assistant/governance sync.
- **v2026.12.20 (2026-12-16)**: Single-repo hotfix: desktop wide-card thumb fixed to 112px height; long-document fixture card drops from ~1530px to 114px.
- **v2026.12.19 (2026-12-16)**: Visible notebook/document-set failures and limit rejections, device-local cache, D5 default shortcut `⌥⇧R`; desktop wide-card horizontal layout fix; Compass D4 sync.
- **v2026.12.18 (2026-12-15)**: Topbar close-button safe area (SP4), search consistency and mobile state retention (LQ1), migration-notice navigation (LQ2), root changelog archiving (LQ3), retired-interface negotiation (GH3), CJK font gate (GH5), kit sync.
- **v2026.12.17 (2026-12-17)**: Unified 8-plugin stable release: OPT-09 L0 hemostasis and module-graph cleanup, Wave 1b EN-wire, OPT-11a mobile polish, OPT-11b i18n compatibility; main bundle 355,668 B gzip.
- **v2026.12.14 (2026-12-11)**: 3.9 encrypted-notebook badges, fail-closed journal/quick capture, shared encrypted-notebook gate, budget-doc alignment, mobile-entry base fix.
- **v2026.12.13 (2026-12-11)**: Unified version 2026.12.13; AI wait hard timeout and business-failure close-out, disabled send-button reasons, bilingual copy and 3.9 compatibility note, ecosystem AI router protocol v2.
- **v2026.12.3 (2026-12-02)**: Cross-version `lv-kit` style isolation and Compass self-healing.
- **v2026.12.2 (2026-12-02)**: Wave 1B zero-copy snippet stack assembly (retired later), minimalist `doc#59` notifications and Compass fixes.
- **v2026.12.1 (2026-12-02)**: Wave 1A hardening, unforgeable bridge credentials, re-entrant cross-window mutex, empty-diary cleanup wizard.
- **v2026.12.0 (2026-12-01)**: Safety hemostasis and kit consistency, Gist credential isolation, strict fail-closed notebook probe.
- **v2026.11.1 (2026-11-30)**: v4.1 unified calendar release: preview cache invalidation, debounced snapshots, scroll-scope fix and SiYuan Style Settings panel.
- **v0.48.100 (2026-11-30)**: v4.0.1 toggles persisted to SiYuan disk, block-assistant `make-superblock-card`, unified snippet-studio selector cards.
- **v0.48.99 (2026-11-30)**: v4.0 `lv-kit` slimming, Task Horizon compatibility, block-assistant right-slot corridor, `repro:audit` closure.
- **v0.48.98 (2026-11-30)**: v3.1 cross-plugin bridge fixes, icon compliance, block-assistant Plan B, Android/desktop narrow-layout fixes.
- **v0.48.97 (2026-11-29)**: V3 focused declutter and persistent undo (Plan A), `lv-kit` v210 third-round UI/block-assistant polish.
- **v0.48.96 (2026-11-28)**: v200 kit slimming, native Compass icon, cross-device snapshot vault, AI privacy gate.
- **v0.48.95 (2026-11-27)**: Zero Protyle DOM residue cleanup, walkthrough blindspot closeout, search-term preservation on sort and Enter debounce.
- **v0.48.94 (2026-11-26)**: Ecosystem refactor milestone: plugin tab grouping, shared hubs, `.lv-ai-thinking` wait card, four-level folded daily zone, 60fps.
- **v0.48.93 (2026-11-23)**: Startup storage staging (18 items → 5), slow-read latch, external sync protection.
- **v0.48.91 ~ v0.48.90 (2026-11-15 ~ 11-13)**: Compass persistent topbar hub and debounce, notification suite and quiet categories, fast switcher; SiYuan 3.8.10+ native doc-tree menu and slash protection, IME guard, clipboard robustness.
- **v0.48.88 ~ v0.48.83 (2026-11-04 ~ 10-29)**: Seven ecosystem pillars and Today activity stream; Apple Bento 3.0 / Liquid Glass 3.0 second panel and unified widgets; full element audit and 17 fixes; snippet stack, selection snapshot and one-click undo; Bento canvas and white floating cards; dynamic import recovery and focus trap.
- **v0.48.0 ~ v0.48.82 (2026-10-20 ~ 10-29)**: Deep penetration search (`@/:` heading, `^` block, `#` tag, `!` bookmark, `-` task, `>` command, `?` cheatsheet), secondary Action Palette (`Ctrl+K` / `⌘K`), attribute-view board/flashcard widgets and workbench scene presets.

> 📌 Full history: [CHANGELOG.md](./CHANGELOG.md).

</details>

![Live Demo](assets/demo-siyuan-speed-switch.webp)

> 📺 Full interactive guides & HD video walkthroughs: [Lv Speed Switch Official Docs](https://docs.68298100.xyz/10-雷切/10.1-雷切-介绍篇) · [Ecosystem Integration Guide](https://docs.68298100.xyz/40-插件联动指南)

---

## 🐴 XiaoLv Plugin Ecosystem

Lv Speed Switch is one of the 8 official marketplace plugins in the XiaoLv ecosystem. All plugins share Lv Compass (the persistent topbar hub), workspace-wide penetration search, and unified backup/restore:

| Plugin | Core Purpose | Marketplace / Repository |
| :--- | :--- | :--- |
| **Lv Check-in** | Local-first habit tracking, event reminders, and multi-dimensional yearly heatmaps | [`siyuan-checkin`](https://github.com/xiaolv-suite/siyuan-checkin) |
| **Lv Home** | 1-to-1 household archive, license/policy expiry alerts, and LifeLog sync | [`siyuan-home`](https://github.com/xiaolv-suite/siyuan-home) |
| **Lv Contacts** | One-person-one-doc relationship management, offline China map, and pre-meeting briefs | [`siyuan-contacts`](https://github.com/xiaolv-suite/siyuan-contacts) |
| **Lv Glean** | Deep reading of clippings, grounded library Q&A, and four academic citation formats | [`siyuan-glean`](https://github.com/xiaolv-suite/siyuan-glean) |
| **Lv Cards** | Native FSRS scheduling, SiYuan 3.9 V2 dual compatibility, and fast card authoring | [`siyuan-lv-cards`](https://github.com/xiaolv-suite/siyuan-lv-cards) |
| **Lv Exam** | Full mock exam environment, targeted wrongbook drills, and A4 two-column paper printing | [`siyuan-exam`](https://github.com/xiaolv-suite/siyuan-exam) |
| **Lv Common** | Native block snippets, dynamic variable templates, snippet nesting, and safe clipboard history | [`xiaolv-common`](https://github.com/xiaolv-suite/xiaolv-common) |
| **Lv Speed Switch** | Instant tab switcher, snippet lab, and smart Floating Ball | [`siyuan-speed-switch`](https://github.com/xiaolv-suite/siyuan-speed-switch) |

💬 **Official community & feedback QQ group**: **871707735** (developers online; bug reports, usage feedback, and feature ideas welcome).

---

## 🎯 Why Lv Speed Switch?

When you open a dozen tabs in SiYuan, switch between projects, or safely debug custom CSS, four pain points appear: **tabs get lost, accidental closes are hard to recover, CSS debugging can break the host, and frequent actions are buried in menus**.

| Pain Point | Native SiYuan / Traditional Limits | Lv Speed Switch Solution |
| :--- | :--- | :--- |
| **Tab pile-up; hard to find and restore** | Titles squeeze into tiny icons after many tabs; finding recently closed tabs is painful. | **Unified Switcher**: Pinyin full/initial search, side-by-side outline/body preview, and `Ctrl+Shift+T` one-click undo-close recovery. |
| **Custom CSS/JS can break the UI** | A bad style rule can white-screen the workspace, even blocking settings access. | **Snippet Studio**: Isolated iframe sandbox preview, line/bracket diagnostics, one-click toggles, 76 official built-in snippets + 26 LianDi community picks (102 total). |
| **Frequent actions have no home** | Common actions hide under nested menus requiring long mouse travel. | **Global Floating Ball (FAB)**: Edge-docked on desktop and mobile, surfaces context-aware actions from the editor selection, with four-way flick gestures. |

---

## 🌟 Three Core Work Surfaces & Feature Highlights

| Surface | Core Purpose | Form Factors & Capabilities |
| :--- | :--- | :--- |
| **Surface 1: Switcher** | **Where to go**: Instant filtering of open tabs, favorites, recently closed notes, and deep block search with a 34% reading preview pane. | Fullscreen/Adaptive Dialog, Right Sidebar Dock, Mobile Sheet; Pinyin initials, path acronym scoring, penetration search, and Action Palette. |
| **Surface 2: Snippet Studio** | **What to customize**: Sandboxed CSS/JS snippet manager (76 built-in + 26 curated community snippets, 102 total) paired with an AI assistant. | Desktop studio; line numbers, bracket diagnostics, zero-dep CSS formatter, recycle bin, and Style Settings. |
| **Trigger: Floating Ball (FAB)** | **Everywhere accessible**: Edge-docked global trigger on desktop and mobile that promotes context-aware actions based on active editor selection. | Free placement or edge snap, 4-way flick gestures, single/double-tap/long-press bindings, 1–9 digit slots, and mobile swipe isolation (`data-prevent-swipe`). |

> Note: The legacy standalone Bento Widget Workbench has been retired under the Plan A focus strategy and consolidated into the topbar Lv Compass.

### Feature Highlights
1. **Deep Penetration Search & Secondary Action Palette (`Ctrl+K` / `⌘K`)**:
   - Prefix routing for `:heading` (or `@heading`), `^block`, `#tag`, `!bookmark`, `-task`, `>command`, and `?` symbol navigation CheatSheet guide; click an active mode pill again to reset the prefix;
   - Press `Ctrl+K` or `⌘K` on any item to open the Action Palette for right/bottom split opening, block link/Markdown link copying, saving open tabs as a Document Set, or exporting an outline mindmap;
   - **Escape contract**: `Esc` closes the topmost overlay/palette directly; clear the query with the explicit × button or `Ctrl+U`. Enter on a no-match query is a no-op and preserves the keyword.
2. **Named Document Sets & Controlled Agent Context**:
   - Snapshot all open tabs into named Document Sets with active-tab focus memory, 3-revision history, pre-restore availability checks, and Markdown restore reports;
   - Exposes bounded read-only workspace and document context capabilities ([Agent Document Context Contract](docs/agent-document-context-m2.md)).

---

## ⚡ 3-Step Quick Start

1. **Invoke**: Press `Alt + Shift + R` (`Option + Shift + R` on macOS) or click the topbar icon to open the Switcher; the old default `S` combination has been returned to Lv Common, and Speed Switch now uses `R`;
2. **Search**: Type document titles, keywords, or Pinyin initials (e.g. `yj` for `研究规范`), or click the mode pills (`@Outline`, `^Block`, `#Tag`, `!Bookmark`, `-Task`) for workspace-wide penetration search;
3. **Act**: Press `Enter` to switch documents, press `Ctrl+K` (or `⌘K`) to open the Action Palette for split opening; after selecting text, the Floating Ball also surfaces context actions for quick capture, collection, or card creation.

---

## 📦 Installation

1. **SiYuan Marketplace (Recommended)**: Open SiYuan `Settings → Marketplace → Plugins`, search for **"Lv Speed Switch"** (`小驴雷切` / `siyuan-speed-switch`), click Install, and enable it;
2. **Manual Offline Installation**: Download `package.zip` (from Releases or local build output) and extract it to `<workspace>/data/plugins/siyuan-speed-switch/`, then enable the plugin in `Settings → Plugins`;
3. **Safe Upgrade & Rollback**: Export a full Config Pack backup in plugin `Settings → Storage` anytime. All user data lives under `data/storage/petal/siyuan-speed-switch/` and remains intact across upgrades or rollbacks.

---

## ⚙️ Settings Overview (10 Configuration Panels)

| Panel | Core Options | Default | Impact & Behavior |
| :--- | :--- | :---: | :--- |
| **1. Appearance** | Skin palette, density (Comfortable / Compact), Reduced Motion | `Host Theme / Comfortable` | Switch skins in real time and disable animations when Reduced Motion is enabled. |
| **2. Behavior** | Pinyin match, reuse open tabs, auto-snapshot on switch | `Enabled` | Controls CJK Pinyin matching, tab deduplication, and scroll/cursor restoration. |
| **3. Panels** | Surface size modes (Fullscreen / Adaptive / Custom), thumbnails, module visibility | `Fullscreen / Enabled` | Configure window dimensions per surface and toggle module entry visibility. |
| **4. Favorites** | Favorite groups, renaming, ordering, and dynamic smart groups | `Ungrouped` | Organize favorite notes into collapsible groups and query-driven smart folders. |
| **5. Quick Actions** | Toolbar action assignment and ordering per surface (Desktop / Sidebar / Mobile) | `Per-surface preset` | Customize topbar/bottom-bar quick actions while keeping Journal directly reachable. |
| **6. Floating Ball** | Desktop/Mobile switches, edge snap, tap/double-tap/long-press/flick bindings, 1–9 slots | `Off (first-use guide)` | Live-preview and bind gestures, appearance, and versioned JSON import/export; no screen edge is occupied until enabled. |
| **7. Document Sets** | Create, overwrite, rename, diff history, restore preview, Essentials auto-open | `On-demand` | Manage workspace tab snapshots with JSON backup and Markdown restore reports. |
| **8. Journal** | Default journal notebook selection and creation behavior | `Prompt on first use` | Target notebook for daily notes, today's tasks, and quick capture. |
| **9. Mobile** | Card columns (Single / Double / Auto), mobile thumbnail height (48–200px) | `Auto / 80px` | Enforces ≥44px touch targets and safe-area insets on mobile screens. |
| **10. Storage** | Usage bars for 18 storage keys, schema health, Config Pack import/export | `Local storage` | Inspect storage quota, migration health, and apply selective Config Pack restores. |

---

## ⌨️ Shortcut Reference

| Windows / Linux | macOS | Scope | Action |
| :--- | :--- | :--- | :--- |
| `Alt + Shift + R` | `Option + Shift + R` | Global (customizable in SiYuan Keymap) | Open Surface 1 (Switcher); the old `S` combination is returned to Lv Common |
| `Ctrl+K` or `⌘K` | `Cmd+K` or `⌘K` | Switcher card / search item | Open Secondary Action Palette for focused item |
| `Shift+F10` | `Shift+F10` | Switcher card | Open context menu for focused card |
| `Ctrl+Shift+T` | `Cmd+Shift+T` | Switcher / Action Palette | Undo close and restore the most recently closed tab |
| `Alt+R` | `Option+R` | Switcher card / search item | Open document in Lv Reader (falls back to default editor if unavailable) |
| `Ctrl+Shift+S` / `⌘⇧S` | `Cmd+Shift+S` / `⌘⇧S` | Action Palette | Save currently opened tabs as a new Document Set |
| `Alt + C` | `Alt + C` | Switcher search item | Copy `siyuan://` block link to clipboard |
| `Home` / `End` / `PgUp` / `PgDn` | `Home` / `End` / `PgUp` / `PgDn` | Switcher / FAB drawer | Jump to first/last card or navigate by page |
| `1 ~ 9` | `1 ~ 9` | Switcher / FAB drawer | Activate candidate 1 through 9 directly |
| `Ctrl + S` | `Cmd + S` | Snippet Studio (Editor) | Save current snippet draft |
| `Ctrl + Shift + D` | `Cmd + Shift + D` | Snippet Studio | Run snippet diagnostics |
| `Ctrl + Z` / `Ctrl + Y` | `Cmd + Z` / `Cmd + Shift + Z` | Snippet Studio (Editor) | Undo / Redo code edits |
| `Esc` | `Esc` | Any surface / modal | Close the topmost modal/palette (clear query with × or `Ctrl+U`) |

---

## ❓ Frequently Asked Questions (FAQ)

### Q1: Why does pressing `Ctrl+P` open SiYuan's built-in search instead of Lv Speed Switch?
- **Answer**: To avoid conflicting with SiYuan's native global search (`Ctrl+P`), Lv Speed Switch uses **`Alt + Shift + R`** (`Option + Shift + R` on macOS) for the Switcher by default; the old default `S` combination has been returned to Lv Common. You can customize any shortcut in SiYuan `Settings` → `Keymap` → `Plugin`.

### Q2: How do I search un-opened documents or specific headings and paragraphs across my workspace?
- **Answer**: Typing a plain keyword immediately filters open tabs first, then progressively queries open document contents and workspace document titles. To penetrate directly into block contents or headings, prefix your query with `^keyword` or `:heading` (or click the `@Outline`, `^Block`, `#Tag`, `!Bookmark`, `-Task` pills).

### Q3: Will dragging the Floating Ball on mobile accidentally trigger SiYuan's native sidebar swipe?
- **Answer**: No. All mobile portals and sheets declare `data-prevent-swipe="true"` with an 8px touch slop classifier so plugin gestures never leak into the host's edge-swipe handler.

---

## 🔒 Privacy & Local-First Commitment

- **100% Local-First**: All core features execute locally inside your SiYuan workspace (`data/storage/petal/siyuan-speed-switch/`). No telemetry, no analytics servers, and no note uploads.
- **Gist Credential Isolation & AI Privacy Gate**: Snippet Gist tokens and secrets are strictly isolated from regular config packs; all AI requests pass through `lvAiGate` with a 1-click "SiYuan Built-in AI Only" toggle in Lv Compass.
- **Cross-Device Snapshot Vault**: `lvSnapshotVault` saves per-device isolated shards under `/data/storage/petal/xiaolv-suite/vault/devices/<deviceId>/` (`manifest.json` + `siyuan-speed-switch.lvsnap.gz`), automatically stripping secrets and tokens.

---

## 🛠️ Release Checklist & Verification

The project enforces strict local-first verification and a comprehensive Release Checklist:
- Run `pnpm run verify:release` for TypeScript type checks, reproducible dual-build audits, unit/contract tests, and 5 Chromium smoke suites;
- The test runner automatically discovers all `*.test.cjs` files across the repository;
- Production build output includes `dist/` and the offline archive `package.zip`;
- Desktop/mobile compatibility follows evidence tiers (browser emulation is a structural smoke test, not Android acceptance);
- Formal published release candidates must satisfy all offline gates and retain the previous rollback archive before sealing.

> Architecture: [System Architecture](docs/architecture.svg) and [Interface Map](docs/interface-map.svg). The current version is `v2027.1.1`.

---

## 📄 License

[MIT License](LICENSE) · Copyright (c) 2026 xiaolv-suite · The current version is `v2027.1.1`.
