<div align="center">

<img src="icon.png" width="88" alt="Lv Speed Switch Logo" />

# Lv Speed Switch (小驴雷切)

**Local-First Unified Switcher, Snippet Stack & Work-Context Platform for SiYuan Note**

3-Layer Penetration Switcher · Sequential Snippet Stack · 102-Snippet Lab (76 Official + 26 Community) & Style Settings · Intelligent Floating Action Button

[![Version](https://img.shields.io/badge/version-2026.12.6-blue)](./plugin.json) [![License: MIT](https://img.shields.io/badge/license-MIT-green)](./LICENSE) [![SiYuan](https://img.shields.io/badge/SiYuan-%3E%3D%203.8.4-brightgreen)](https://b3log.org/siyuan) [![Docs](https://img.shields.io/badge/Docs-docs.68298100.xyz-5e59cb)](https://docs.68298100.xyz/10-雷切/10.1-雷切-介绍篇)

> **Latest stable release: v2026.12.6 (2026-12-03)** · [📖 Official Docs](https://docs.68298100.xyz/10-雷切/10.1-雷切-介绍篇) · [中文文档](./README.md) · [Changelog](./CHANGELOG.md)<br>
> Minimum Supported Host Version: **SiYuan Note v3.8.4+** (Desktop, Sidebar Dock & Mobile)

<br/>

<img src="preview.png" alt="Lv Speed Switch Interface Preview" width="880" />

</div>

---

**What problem does Lv Speed Switch solve?**
When working with dozens of opened tabs and multiple projects in SiYuan Note, heavy knowledge workers face four constant pain points: **losing track of open tabs, struggling to recover accidentally closed workspace contexts, scattering cross-document excerpts, and risking host stability when tweaking custom CSS/JS**.

**Lv Speed Switch** is a **local-first unified switcher and work-context platform** for SiYuan Note ([Interface Map](docs/interface-map.svg) · [Architecture Diagram](docs/architecture.svg)). It connects **core productivity surfaces**—the Switcher (Surface 1), Snippet Studio & Sequential Snippet Stack, and an intelligent Floating Action Button (FAB)—so you can find, preview, switch, capture, and restore your work context in under a second.

---

## What's New In v2026.12.6 (2026-12-03)

- **3-Layer Penetration Search, Zero-Copy Snippet Stack & 102-Snippet Lab**: Supports 3-layer penetration search (`:heading` / `^block`), zero-copy Sequential Snippet Stack (`((id))` / `{{SELECT}}`), 76 built-in + 26 curated community snippets (102 total), native SiYuan `Style Settings`, and Gist credential isolation;
- **UI P0 Fixes & Shared `lv-kit` Ecosystem Upgrade**: Sanitized raw `<span data-type="strong">` tags in outline cards and fixed invisible filled SVG icons; integrated **Lv Compass & Quick Action Dock** (20 built-in actions / 3 scene presets / short-alias direct trigger / no-code Custom Action Workshop), minimalist `lvNotify` center, `Alt+B` Block Assistant, `lvAiGate` privacy guard, per-device cross-machine Vault (`/data/storage/petal/xiaolv-suite/vault/devices/<deviceId>/`), and SiYuan 3.9 native flashcard icon avoidance with `repro:audit`, `package.zip.sha256`, zero `:has(`, and `disabledInPublish: false`.

![Live Demo](assets/demo-siyuan-speed-switch.webp)

> 📺 Full interactive guides & HD video walkthroughs: [Lv Speed Switch Official Docs](https://docs.68298100.xyz/10-雷切/10.1-雷切-介绍篇) · [Ecosystem Integration Guide](https://docs.68298100.xyz/40-插件联动指南)

<details>
<summary>View Previous Release Highlights (v2026.12.3 and earlier · Full history in <a href="./CHANGELOG.md">CHANGELOG.md</a>)</summary>

- **v2026.12.3 (2026-12-02)**: Ecosystem 2026.12.3 hotfix — cross-version `lv-kit` style isolation and Compass self-healing.

- **v2026.12.2 (2026-12-02)**: Ecosystem Wave 1B zero-copy snippet stack assembly (`((id))` / `{{SELECT}}`), `doc#59` minimalist notifications, and 7 Compass fixes.

- **v2026.12.1 (2026-12-02)**: Ecosystem Wave 1A hardening & kit closure — unforgeable `callerProof` bridge credentials, re-entrant cross-window mutexes, and `12-01` empty-diary cleanup wizard.

- **v2026.12.0 (2026-12-01)**: Ecosystem 2026.12.0 safety hemostasis & kit consistency release — P1 Gist secret migration, runtime safety hardening, and `listOpenNotebooksStrict` fail-closed notebook probe.

- **v2026.11.1 (2026-11-30)**: Ecosystem v4.1 CalVer milestone — preview cache invalidation, debounce snapshot guard, scroll scope fix, and SiYuan Style Settings panel.

- **v0.48.100 (2026-11-30)**: v4.0.1 shared `lv-kit` disk persistence, `make-superblock-card` catalog entry, and Snippet Studio unified selector cards.

- **v0.48.99 (2026-11-30)**: v4.0 shared `lv-kit` slimming, Task Horizon compatibility, Block Assistant 8px right-slot hover corridor, and `repro:audit` 3/3 closure.

- **v0.48.98 (2026-11-30)**: v3.1 cross-plugin bridge fixes, `<=20KB` icon compliance, `lv-kit` Plan B Block Assistant, and Android/desktop-mirror fixes.

- **v0.48.97 (2026-11-29)**: V3 streamlined declutter (Plan A consolidation), undo persistence, and `lv-kit` v210 R3 UI/Block-Assistant polish.

- **v0.48.96 (2026-11-28)**: Shared `lv-kit` v200 slimming, restored SiYuan `litheness` compass icon, `lvSnapshotVault` disaster recovery, and `lvAiGate` privacy gate.

- **v0.48.95 (2026-11-27)**: Synced `lv-kit` zero-Protyle-DOM-residue alignment, walkthrough blindspot P0/P1 polish, and search stability hardening.

- **v0.48.94 (2026-11-26)**: Milestone release with Plugin Tab Grouping & source badges, shared Launchpad/AI Router/Block Assistant hubs, `.lv-ai-thinking` wait UX, `#### 🐴 小驴记录` diary zone, and zero `:has()` 60fps performance.
- **v0.48.93 (2026-11-23)**: Startup storage staging (18 keys narrowed to 5 core keys), slow-read latch & external sync guard.

- **v0.48.88 (2026-11-04)**: Integrated all 7 Lv ecosystem pillars, Surface 1 Activity Stream toolbar & footer status pill, modal Escape focus-stack hardening, Snippet Stack AI synthesis, and 30 real-host isolated E2E tests.
- **v0.48.87 (2026-11-01)**: Second Panel Apple Bento 3.0 / Liquid Glass 3.0 Overhaul, Organic WidgetKit Composition, Widget Store 100% Visually Unified with golden size recommendations, 9 host linkages and 12 ecosystem bridges verified.
- **v0.48.86 (2026-11-01)**: 286-element full inventory audit at 100% coverage, 17 stock defects resolved (B-01~B-17), snippet store "💎 Featured Gems" premier view with 10 LianDi community CSS masterpieces, sandbox iframe 11-category hero probes, and reading rail truncation fix.
- **v0.48.85 (2026-10-31)**: Snippet Stack end-to-end wiring, selection snapshot persistence, one-click Undo restoration, and single-source version governance.
- **v0.48.84 (2026-10-30)**: Full-surface Bento dual-layer canvas and floating white cards (`--sw-shadow-bento`), cross-surface reactive metrics bar, strict two-tone color separation (`--sw-color-accent` vs. `--sw-color-data`), and stepped Escape query clearing.
- **v0.48.83 (2026-10-29)**: Snippet Studio dynamic import error recovery, unified `activeDialogs` teardown on `onunload`, modal focus trapping (`trapDialogFocus`), and input debounce optimization.
- **v0.48.80 ~ v0.48.82 (2026-10-29)**: Widget card `F/C/M` keyboard shortcuts and long-press context menu, UserCSS `@var` validation, and 76 built-in curated CSS snippets.
- **v0.48.0 ~ v0.48.79 (2026-10-20 ~ 2026-10-29)**: Deep penetration search (`@/:` headings, `^` blocks, `#` tags, `!` bookmarks, `-` tasks, `>` commands, `?` CheatSheet), secondary Action Palette (`Ctrl+K` / `⌘K`), AV board & flashcard widgets, and 4 Workbench scene presets.

</details>

---

## 📦 Installation

1. **SiYuan Marketplace (Recommended)**: Open SiYuan `Settings` → `Marketplace` → `Plugins`, search for **"Lv Speed Switch"** (or **小驴雷切**), click Install, and enable it;
2. **Manual Offline Installation**: Download `package.zip` (from Releases or local build output) and extract it to `<workspace>/data/plugins/siyuan-speed-switch/`, then enable the plugin in `Settings` → `Plugins`;
3. **Safe Upgrade & Rollback**: Export a full Config Pack backup in plugin `Settings` → `Storage` anytime. All user data lives under `data/storage/petal/siyuan-speed-switch/` and remains intact across upgrades or rollbacks.

---

## ⚡ 3-Step Quick Start

1. **Invoke**: Press `Alt + Shift + S` (`Option + Shift + S` on macOS) or click the topbar icon to open Surface 1 (Switcher);
2. **Search**: Type document titles, keywords, or Pinyin initials, or click the mode pills (`@Outline`, `^Block`, `#Tag`, `!Bookmark`, `-Task`) for deep penetration search;
3. **Act & Capture**: Press `Enter` to jump to the target note, press `Ctrl+K` (or `⌘K`) to open the Action Palette, or select text in the editor and trigger "Capture Selection to Stack" from the Floating Ball!

---

## 🌟 Three Core Work Surfaces & Key Features

| Surface | Core Purpose | Form Factors & Capabilities |
| :--- | :--- | :--- |
| **Surface 1: Switcher** | **Where to go**: Instant filtering of open tabs, favorites, recently closed notes, and deep block search with a 34% reading preview pane. | Fullscreen/Adaptive Dialog, Right Sidebar Dock, Mobile Sheet; Pinyin initials, path acronym scoring, penetration search, and Action Palette. |
| **Surface 2: Snippet Studio** | **What to customize & collect**: Sandboxed CSS/JS snippet manager (76 built-in + 26 curated community snippets, 102 total) paired with AI assistant and **Sequential Snippet Stack**. | Desktop studio (with standalone Snippet Stack dialog on mobile/sidebar); line numbers, bracket diagnostics, zero-dep CSS formatter, recycle bin, TextFold 5-level slicing, and batch assembly. |
| **Trigger: Floating Ball (FAB)** | **Everywhere accessible**: Edge-docked global trigger on desktop and mobile that promotes context-aware actions based on active editor selection. | Free placement or edge snap, 4-way flick gestures, single/double-tap/long-press bindings, 1–9 digit slots, and mobile swipe isolation (`data-prevent-swipe`). |

> Note: The legacy standalone Bento Widget Workbench was retired in v0.48.97 (Plan A) and consolidated into Lv Compass.

### Feature Highlights
1. **Deep Penetration Search & Secondary Action Palette (`Ctrl+K` / `⌘K`)**:
   - Prefix routing for `:heading` (or `@heading`), `^block`, `#tag`, `!bookmark`, `-task`, `>command`, and `?` symbol navigation CheatSheet guide; click an active mode pill again to reset the prefix;
   - Press `Ctrl+K` or `⌘K` on any item to open the Action Palette for right/bottom split opening, block link/Markdown link copying, saving open tabs as a Document Set, or exporting an outline mindmap;
   - **Stepped Escape**: First `Esc` clears query text while keeping the mode prefix, second `Esc` clears the prefix, and third `Esc` closes the dialog.
2. **Sequential Snippet Stack & TextFold 5-Level Slicing**:
   - Capture multi-document selections into a bounded 32-slot stack with multi-fragment tabs (`Raw Fragment`, `Key Insights`, `Action Items`) and verbatim `((blockId "anchor"))` backlinks;
   - Reorder with `Alt+↑/↓`, edit inline with `F2`, pin important slices, undo accidental removals/clears, and batch-assemble into today's journal, active editor, a new document, or clipboard.
3. **Named Document Sets & Controlled Agent Context**:
   - Snapshot all open tabs into named Document Sets with active-tab focus memory, 3-revision history, pre-restore availability checks, and Markdown restore reports;
   - Exposes bounded read-only workspace and document context capabilities ([Agent Document Context Contract](docs/agent-document-context-m2.md)).

---

## ⌨️ Shortcut Reference

| Windows / Linux | macOS | Scope | Action |
| :--- | :--- | :--- | :--- |
| `Alt + Shift + S` | `Option + Shift + S` | Global (customizable in SiYuan Keymap) | Open Surface 1 (Switcher) |
| `Ctrl+K` or `⌘K` | `Cmd+K` or `⌘K` | Switcher card / search item | Open Secondary Action Palette for focused item |
| `Shift+F10` | `Shift+F10` | Switcher card | Open context menu for focused card |
| `Ctrl+Shift+T` | `Cmd+Shift+T` | Switcher / Action Palette | Undo close and restore the most recently closed tab |
| `Alt+R` | `Option+R` | Switcher card / search item | Open document in Lv Reader (falls back to default editor if unavailable) |
| `Ctrl+Shift+S` / `⌘⇧S` | `Cmd+Shift+S` / `⌘⇧S` | Action Palette | Save currently opened tabs as a new Document Set |
| `Alt + C` | `Alt + C` | Switcher search item | Copy `siyuan://` block link to clipboard |
| `Alt + S` | `Option + S` | Action Palette | Capture selection or focused item into Snippet Stack |
| `Home` / `End` / `PgUp` / `PgDn` | `Home` / `End` / `PgUp` / `PgDn` | Switcher / Workbench | Jump to first/last card or navigate by page |
| `1 ~ 9` | `1 ~ 9` | Switcher / FAB drawer | Activate candidate 1 through 9 directly |
| `Ctrl + S` | `Cmd + S` | Snippet Studio (Editor) | Save current snippet draft |
| `Ctrl + Shift + D` | `Cmd + Shift + D` | Snippet Studio | Run snippet diagnostics |
| `Ctrl + Z` / `Ctrl + Y` | `Cmd + Z` / `Cmd + Shift + Z` | Snippet Studio (Editor) | Undo / Redo code edits |
| `F2` / `Alt + ↑/↓` | `F2` / `Option + ↑/↓` | Sequential Snippet Stack (Right Rail / Dialog) | Inline-edit slice / Reorder slices |
| `Esc` | `Esc` | Any surface / modal | Stepped query clear / blur editor / close active modal |

---

## ⚙️ Settings Overview (10 Configuration Panels)

| Panel | Core Options | Default | Impact & Behavior |
| :--- | :--- | :---: | :--- |
| **1. Appearance** | Skin palette, density (Comfortable / Compact), Reduced Motion | `Host Theme / Comfortable` | Switch skins in real time and disable animations when Reduced Motion is enabled. |
| **2. Behavior** | Pinyin match, reuse open tabs, auto-snapshot on switch | `Enabled` | Controls CJK Pinyin matching, tab deduplication, and scroll/cursor restoration. |
| **3. Panels** | Surface size modes (Fullscreen / Adaptive / Custom), thumbnails, module visibility | `Fullscreen / Enabled` | Configure window dimensions per surface and toggle module entry visibility. |
| **4. Favorites** | Favorite groups, renaming, ordering, and dynamic smart groups | `Ungrouped` | Organize favorite notes into collapsible groups and query-driven smart folders. |
| **5. Quick Actions** | Toolbar action assignment and ordering per surface (Desktop / Sidebar / Mobile) | `Per-surface preset` | Customize topbar/bottom-bar quick actions while keeping Journal directly reachable. |
| **6. Floating Ball** | Desktop/Mobile switches, edge snap, tap/double-tap/long-press/flick bindings, 1–9 slots | `Enabled` | Live-preview and bind gestures, appearance, and versioned JSON import/export. |
| **7. Document Sets** | Create, overwrite, rename, diff history, restore preview, Essentials auto-open | `On-demand` | Manage workspace tab snapshots with JSON backup and Markdown restore reports. |
| **8. Journal** | Default journal notebook selection and creation behavior | `Prompt on first use` | Target notebook for daily notes, today's tasks, and Snippet Stack journal assembly. |
| **9. Mobile** | Card columns (Single / Double / Auto), mobile thumbnail height (48–200px) | `Auto / 80px` | Enforces ≥44px touch targets and safe-area insets on mobile screens. |
| **10. Storage** | Usage bars for 18 storage keys, schema health, Config Pack import/export | `Local storage` | Inspect storage quota, migration health, and apply selective Config Pack restores. |
---

## ❓ Frequently Asked Questions (FAQ)

### Q1: Why does pressing `Ctrl+P` open SiYuan's built-in search instead of Lv Speed Switch?
- **Answer**: To avoid conflicting with SiYuan's native global search (`Ctrl+P`), Lv Speed Switch uses **`Alt + Shift + S`** (`Option + Shift + S` on macOS) for the Switcher by default. You can customize any shortcut in SiYuan `Settings` → `Keymap` → `Plugin`.

### Q2: How do I search un-opened documents or specific headings and paragraphs across my workspace?
- **Answer**: Typing a plain keyword immediately filters open tabs first, then progressively queries open document contents and workspace document titles. To penetrate directly into block contents or headings, prefix your query with `^keyword` or `:heading` (or click the `@Outline`, `^Block`, `#Tag`, `!Bookmark`, `-Task` pills).

### Q3: Does clicking the Floating Ball clear my current text selection before capturing to the Snippet Stack?
- **Answer**: No. v0.48.85 caches active `.protyle-wysiwyg` editor selections along with the paragraph's `data-node-id` before focus moves to the FAB or Switcher dialog, ensuring accurate slice capture and `((blockId "anchor"))` backlinks. Accidental removals or clears can be undone with one click via the **Undo** button.

### Q4: Will dragging the Floating Ball on mobile accidentally trigger SiYuan's native sidebar swipe?
- **Answer**: No. All mobile portals and sheets declare `data-prevent-swipe="true"` with an 8px touch slop classifier so plugin gestures never leak into the host's edge-swipe handler.

---

## 🔒 Privacy & Local-First Commitment

- **100% Local-First**: All core features execute locally inside your SiYuan workspace (`data/storage/petal/siyuan-speed-switch/`). No telemetry, no analytics servers, and no note uploads.
- **Gist Credential Isolation & AI Privacy Gate**: Snippet Gist tokens and secrets are strictly isolated from regular config packs; all AI requests pass through `lvAiGate` with a 1-click "SiYuan Built-in AI Only" toggle in Lv Compass.
- **Cross-Device Snapshot Vault**: `lvSnapshotVault` saves per-device isolated shards under `/data/storage/petal/xiaolv-suite/vault/devices/<deviceId>/` (`manifest.json` + `siyuan-speed-switch.lvsnap.gz`), automatically stripping secrets and tokens.

---

## 🐴 XiaoLv Plugin Ecosystem

| Plugin | Core Purpose | Repository |
| :--- | :--- | :--- |
| **Lv Check-in** | Local-first habit tracking, countdowns, and yearly heatmaps | [`siyuan-checkin`](https://github.com/xiaolv-suite/siyuan-checkin) |
| **Lv Home** | 1-to-1 `.sy` household archive, expiry alerts, and LifeLog sync | [`siyuan-home`](https://github.com/xiaolv-suite/siyuan-home) |
| **Lv Contacts** | One-person-one-doc PRM, offline China map, and pre-meeting briefs | [`siyuan-contacts`](https://github.com/xiaolv-suite/siyuan-contacts) |
| **Lv Glean** | Deep reading library, grounded library Q&A, and 4 academic citations | [`siyuan-glean`](https://github.com/xiaolv-suite/siyuan-glean) |
| **Lv Cards** | Native FSRS flashcards, SiYuan 3.9 V2 compatibility, and authoring studio | [`siyuan-lv-cards`](https://github.com/xiaolv-suite/siyuan-lv-cards) |
| **Lv Exam** | Timed mock exams, targeted wrongbook drills, and A4 dual-column printing | [`siyuan-exam`](https://github.com/xiaolv-suite/siyuan-exam) |
| **Lv Common** | Native block snippets, dynamic variable forms, and safe clipboard history | [`xiaolv-common`](https://github.com/xiaolv-suite/xiaolv-common) |
| **Lv Speed Switch** | Instant tab switcher, sequential snippet stack, snippet lab, and FAB | [`siyuan-speed-switch`](https://github.com/xiaolv-suite/siyuan-speed-switch) |

---

## 🛠️ Release Checklist & Verification

The project enforces strict local-first verification and a comprehensive Release Checklist:
- Run `pnpm run verify:release` for TypeScript type checks, reproducible dual-build audits, unit/contract tests, and smoke tests;
- The test runner automatically discovers all `*.test.cjs` files across the repository;
- Production build output includes `dist/` and the offline archive `package.zip`;
- Host compatibility verification across desktop and mobile platforms (browser emulation is a structural smoke test, not Android acceptance);
- Formal published candidate builds must satisfy all offline gating tests and retain the previous rollback archive before sealing.

> The current version is `v2026.12.6`
