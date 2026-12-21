<div align="center">

<img src="icon.png" width="88" alt="Lv Speed Switch Logo" />

# Lv Speed Switch (小驴雷切)

**Local-First Unified Switcher & Work-Context Platform for SiYuan Note**

3-Layer Penetration Switcher · 102-Snippet Lab (76 Official + 26 Community) & Style Settings · Intelligent Floating Action Button

[![Version](https://img.shields.io/badge/version-2026.12.34-blue)](./plugin.json) [![License: MIT](https://img.shields.io/badge/license-MIT-green)](./LICENSE) [![SiYuan](https://img.shields.io/badge/SiYuan-%3E%3D%203.8.4-brightgreen)](https://b3log.org/siyuan) [![Docs](https://img.shields.io/badge/Docs-docs.68298100.xyz-5e59cb)](https://docs.68298100.xyz/10-雷切/10.1-雷切-介绍篇)

> **Latest stable release: v2026.12.34 (2026-12-21)** · [📖 Official Docs](https://docs.68298100.xyz/10-雷切/10.1-雷切-介绍篇) · [中文文档](./README.md) · [Changelog](./CHANGELOG.md)<br>
> Minimum Supported Host Version: **SiYuan Note v3.8.4+** (Desktop, Sidebar Dock & Mobile)

<br/>

<img src="preview.png" alt="Lv Speed Switch Interface Preview" width="880" />

</div>

---

**What problem does Lv Speed Switch solve?**
When working with dozens of opened tabs and multiple projects in SiYuan Note, heavy knowledge workers face three constant pain points: **losing track of open tabs, struggling to recover accidentally closed workspace contexts, and risking host stability when tweaking custom CSS/JS**.

**Lv Speed Switch** is a **local-first unified switcher and work-context platform** for SiYuan Note ([Interface Map](docs/interface-map.svg) · [Architecture Diagram](docs/architecture.svg)). It connects **core productivity surfaces**—the Switcher (Surface 1), Snippet Studio, and an intelligent Floating Action Button (FAB)—so you can find, preview, switch, and restore your work context in under a second.

---

## What's New In v2026.12.34 (2026-12-21)

> Follows `v2026.12.33` (unified `2026.12.34` across all 8 plugins). This release closes the release-readiness and UI quality pass for Lv Speed Switch: AA (≥4.5:1) text contrast for the apple/paper skins plus removal of the dead `--lv-m-text-caption*` tokens; a Chinese-literal AST scanner with a ratchet-only baseline (1093→1071) and six new bilingual keys; accessible names/tooltips locked for the four pure-icon card actions (close copy clarified as "Close tab"); and a readiness snapshot script that only refreshes the Current line while preserving Previous history. User Markdown is unchanged.

- **Skin contrast & dead tokens**: apple `--b3-theme-on-surface-light` `rgba(29,29,31,.62)` (4.60:1 on bg), primary `#006edc` (4.52:1); paper `rgba(47,42,34,.66)` (4.56:1), `#b2542e` (4.52:1); midnight unchanged; removed unused `--lv-m-text-caption`/`--lv-m-text-caption-line`; `skin-contrast` tightened from 3:1 to ≥4.5:1 for all pairs (including composited surface).
- **i18n gate**: new `scripts/check-i18n-literals.cjs` AST scanner and `check:i18n` command with a ratchet baseline (tightened to 1071 after integration; only-decrease), migrating 21 visible Chinese fallbacks in `doc-search-ui`/`settings-sections` and adding 6 bilingual keys (1524=1524 parity).
- **Card hints & readiness**: the four pure-icon card actions (pin/favorite/close tab/copy block link) lock paired `aria-label`+`title` contracts and tests; `readiness:snapshot` now refreshes only the Current line and preserves Previous/history rows.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `check:i18n`, `readiness:snapshot`, `release:check`, full `pnpm test` and contract tests per release record.

## Previous Release · v2026.12.33 (2026-12-20)

> Follows `v2026.12.32` (unified `2026.12.33` across all 8 plugins). This release ships the first batch of Mobile Space & Density Spec v1 for Lv Speed Switch: the settings tab strip shrinks 57→46px, the status row 52→44px, content starts at y=201 (was 226), the document-set form 200→96px with save/export/import on one row, and the document-set guide collapses 418→46px by default on phones via native details/summary while staying expanded on desktop (`open = innerWidth > 560`). The native ▼ marker is hidden on desktop and the title weight matches the former strong heading. Desktop 1440×900 has zero regression; dark, 320×568 and 130% font were re-checked. User Markdown is unchanged.

- **Mobile density v1 (settings)**: 46px single-row scrollable tabs (34px visual tabs with transparent 46px hit areas); 44px single-line status bar with a real 44px undo target; search row 61→55px; document-set guide uses `<details>`/`<summary>` collapsed by default on phones and preserves all original content plus Essentials when expanded; document-set form uses a full-width 44px input plus three 44px buttons in one row; Essentials card tightened.
- **Desktop 1440 parity**: base summary rules hide native markers (`list-style:none`/`::-webkit-details-marker`/`::marker`) and match the former `strong` weight 700; the custom ▾ only appears at ≤560px; desktop sidebar tabs, horizontal form and expanded guide are unchanged.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `readiness:snapshot`, `release:check`, full `pnpm test` and contract tests per release record.

## Previous Release · v2026.12.32 (2026-12-20)

> Follows `v2026.12.31` (unified `2026.12.32` across all 8 plugins). This KIT P1 + follow-up batch (KIT-09/10/11/04/05) ships the unified secret-host single write path and default-deny gate, exact 8-plugin topbar allowlist and close/last-owner recovery, bridge cycle/re-entrancy guards, AI router policy-rejection fallback and source-aware configuration, explicit install lifecycles with restorable global aliases, notice listeners tied to owner lifecycle, streaming reader release, post-receipt snackbar delivery, and external popup collection that defaults to closed and only hides compressed blocks. User Markdown is unchanged.

- **KIT P1 shared base**: KIT-01 exact 8-plugin topbar allowlist and close/last-owner recovery (with lossless restore and external baseline refresh); KIT-13 bridge cycle/re-entrancy guards and structured check-in outcome with active hop/cycle chain; KIT-06 AI router policy rejections fall back without interrupting requests and source-aware `isConfigured`; KIT-07/08 unified `lv-secret-host` single write path, default-deny gate, router/notice integration, source-aware AI destination preflight and 12px alignment; KIT P1 CI closeout (static imports, error-copy gate and size gates).
- **Follow-up batch (KIT-09/10/11/04/05)**: streaming readers release via `try/finally` and only fall back on 404/405; router/gate/ui-prefs explicit install lifecycle with restorable global aliases; notice listeners and import-time side effects start/stop with owner lifecycle and can reload (no permanent legacy-compat owner, cross-bundle restore and gate/hub combined cleanup); native snackbar delivers post-receipt before hiding; external popup collection defaults to closed, compressed blocks are only hidden and remain recoverable.
- **Lv Speed Switch closeout**: approved production module-graph ceiling 146→148 (KIT-10 adds static imports of the shared `lv-ai-gate` and `lv-ai-router` modules in `lifecycle-commands`) and approved bundle baseline adjustments; readiness snapshot/sidecar aligned to the build; shared kit contents and user Markdown are unchanged.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `readiness:snapshot`, `release:check`, full `pnpm test` and contract tests per release record.

## Previous Release · v2026.12.31 (2026-12-20)

> Follows `v2026.12.30` (unified `2026.12.31` across all 8 plugins). This code-review P1 fix round syncs the shared lv-kit KIT-02 lossless snapshot/DR changes (no more lossy redaction or accidental changes to ordinary text/fields) and closes SS-02 user-visible hardcoded Chinese (action palette, doc-search preview, settings dual-ball copy, quick-action feedback, doc-tree preview badge, external bridge save failure, etc.) with 39 new aligned zh/en keys; user Markdown is unchanged.

- **KIT-02 lossless snapshot / DR**: shared `lv-kit-vault` snapshots and DR exports now serialize losslessly instead of lossy redaction or touching ordinary text/fields; the Lv Speed Switch vault adapter is aligned with regression tests.
- **SS-02 i18n cleanup**: user-visible Chinese in `palette-host`, `doc-search-ui`, `settings-sections`, `quick-actions-host`, `doc-search-host`, `doc-tree-host` and `lifecycle-commands` now goes through i18n keys; `zh-CN.json`/`en.json` grow from 1479 to 1518 keys with identical key sets, no CJK in English and matching placeholders.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `readiness:snapshot`, `release:check` and i18n/contract tests per release record.

## Previous Release · v2026.12.30 (2026-12-20)

> Follows `v2026.12.29` (unified `2026.12.30` across all 8 plugins). This second UI walkthrough fix round (topic#147 / topic#149) delivers: Lv Speed Switch mobile card meta no longer squeezed by the 180px action column, unified mobile toolbar second-row buttons, and collapsed preview rail hiding redundant chrome; shared lv-kit B overlay/control refresh with 44px mobile and coarse-pointer targets (including sheet search history/recent chips and display labels for muted notification categories); doc-tree counters and platform subtitle/kbd/snippet kind/status font sizes raised to 12px with a repo-wide literal font-size gate; production Terser now excludes lv-kit-*.js so artifacts match public byte-for-byte. User Markdown is unchanged and Stage 1 items are deferred by the cut line.

- **Mobile switcher (topic#147)**: mobile card meta is no longer squeezed by the 180px action column and keeps a 48px bottom action row; mobile toolbar second-row buttons share one appearance/size and duplicate card-action/padding conflicts are removed; collapsed preview rail hides body/header chrome.
- **Shared kit B (topic#149)**: Compass/dock/settings/capture overlay buttons and controls refreshed to modern cards; mobile/coarse-pointer attachments and document picker gain 44px hit areas; mobile sheet search history/recent chips reach 44px; unified settings shows friendly display names for muted categories (`launchpad` / `launchpad-onboarding` / `launchpad-convergence`) while mute/unmute still uses the original IDs.
- **Font floor (topic#149)**: doc-tree counters/badges 10px→12px plus a repo-wide literal font-size gate; platform subtitle, kbd, snippet kind and preview status (6 places) 10px→12px.
- **Build contract**: webpack production Terser excludes lv-kit-*.js so dist/lv-kit-* matches public/ byte-for-byte.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `readiness:snapshot`, `release:check` and full test results per release record.

## Previous Release · v2026.12.29 (2026-12-19)

> Follows `v2026.12.28` (suite bump to `2026.12.29`). This release focuses on switcher surface polish (topic#139) and Q-wave UX fixes (topic#140): refined middle-surface cards with an adaptive preview rail, native confirm fallback removal with dynamic overlay governance, Q-01 favorite/history panel and FAB/snippet overlay token convergence, a 12px mobile font floor and coarse-pointer touch targets; user Markdown is unchanged and Stage 1 items are deferred by the cut line.

- **Switcher middle surface (topic#139)**: refined middle-surface cards and adaptive preview rail; 64-72px plugin rows preserved and the preview rail hidden when no docs match.
- **Dynamic overlay governance (topic#140)**: native confirm fallbacks cleared, dynamic overlay layers converged, recent searches persisted.
- **Q-01 layer tokens**: favorite/history panels, FAB and snippet overlays converge on tokens/caps.
- **Mobile usability**: font floor raised to 12px; copy button and mode chip coarse-pointer touch targets.
- **Contract fixtures (Q-10)**: SiYuan API contract fixture refreshed to 3.9.0.
- **Shared base**: lv-kit Wave1 K-03~K-06 sync; new read-only Linux zip preflight workflow.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `check:release`, `readiness:snapshot` and full test results per release record.

## Previous Release · v2026.12.28 (2026-12-18)
> Follows `v2026.12.22` (unified `2026.12.28` across all 8 plugins). No new features: syncs the shared lv-kit K-01 notice-kit zero-behavior slimming and the K-02 Compass `lv-kit-capture.js` lazy chunk (backup/restore moved into `lv-kit-vault.js`), and updates Lv Speed Switch disaster-recovery/release contract fixtures and the readiness snapshot; user Markdown is unchanged and Stage 1 items are deferred by the cut line.

- **Shared base (K-01/K-02)**: zero-behavior slimming of `lv-notice-kit` (minified 184,122→178,050 B); Compass splits out `lv-kit-capture.js` with backup/restore in `lv-kit-vault.js`; `publish.resources` registers `lv-kit-capture.js` and K-01 type predicates are synced.
- **Contract fixtures**: the disaster-recovery fixture preloads the real K-02 `lv-kit-vault` chunk, and release snapshot sizes / whitelists register `lv-kit-capture.js`.
- **Gates**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `check:release`, `readiness:snapshot` and full tests per release record.

## Previous Release · v2026.12.22 (2026-12-17)

> Follows `v2026.12.21` (unified `2026.12.22` across all 8 plugins). This release closes out mobile switcher polish and test debt: hide the empty state/grammar pills/three buttons during queries or results so the first result is not covered by the bottom bar, make key 390px targets at least 44px, show "notebook / human-readable hPath" in wide-card path summaries, and align `third-party-lifecycle` case4 with the GH3 retirement contract; user Markdown is unchanged.

- **SL-B1 hide empty state during queries**: `applySearch` toggles `.sw__empty.hidden` by keyword and restores it when cleared with no tabs; async repaint/tab close keep it hidden and `.sw__empty[hidden]` overrides flex; 390px places the first result above the bottom bar.
- **SL-B2 390px key targets ≥44px**: mobile switcher surface toggle, toolbar icons/clear/sort/history/favorites/journal/doc-tree/snippets/settings/help, scope chips, grammar pills and recent searches are all 44px; 30 visible buttons in empty/query states measure ≥44px with no horizontal overflow.
- **SL-B5 wide-card path summary**: `buildOpenedDocumentPathSummary` renders "notebook / human-readable hPath" without async IDs or `.sy`, keeps the full path in the `title` tooltip and preserves `card.dataset.searchPath`; falls back to the human title without hPath.
- **SL-B4 smoke contract**: `third-party-lifecycle-browser-smoke.cjs` case4 consumes `HOME_SURFACE_RETIRED`/`HomeSurfaceRetiredError`/`moduleId` and asserts `homeModule.retired` capability negotiation.
- **Gates**: `tsc --noEmit`, `webpack --mode production`, `check:bundle` (gzip 360,966 B ≤ 367,728 B ratchet), `check:release`, `readiness:snapshot` and full tests per release record.

## Previous Release · v2026.12.21 (2026-12-17)

> Follows `v2026.12.20` (unified `2026.12.21` across all 8 plugins). This release includes the shared lv-kit base sync; it also includes Lv Speed Switch `ca56f385` Compass `compass-search` relay with the current query (desktop/mobile), sync churn fixes (equal repeat `registerQuickAction` writes skipped, `sw_document_sets` stores only `{schemaVersion, sets}` without derived fields) and mobile home UI fixes (single-line ellipsis for links in thumbnails, decorative subtrees skipped in blank-thumb detection, 16px mobile bottom safe area); user Markdown is unchanged.

- **Compass search relay with query (ca56f385)**: Lv Speed Switch consumes the Compass `compass-search` entry carrying the current query so desktop switcher and mobile search relay open with the term prefilled.
- **Sync churn fixes**: `registerQuickAction` compares existing adapter actions by normalized persisted shape (label 4-char cap / icon / targets) and skips `saveQuickActions` for equivalent repeat registrations; `sw_document_sets` persists only `{schemaVersion, sets}` with JSON equality skip instead of saving `changed/truncated/...` derived fields.
- **Mobile home UI fixes**: links inside mobile thumbnails use single-line ellipsis; `thumbNodeVisible`/`isBlankThumbNode` recursively skip `.protyle-attr/.protyle-action/.protyle-gutters/.protyle-background__icon` decorative subtrees and require a valid `src` for `img`; mobile bottom bar padding-bottom is `max(calc(space-sm + env(safe-area-inset-bottom)), 16px)`.
- **Safe confirm keyboard (P0) & honest complete-all-tasks copy**: safe default Cancel focus and Enter/Esc semantics; honest copy/receipt with real check-in action and no batch undo promise.
- **Notices/search/quick actions/settings/recovery/AI/block assistant/governance**: source filters and clear-read, query restore, renamed quick actions, 9 settings sections, M-23 restore fix/failure list/result panel, honest AI copy and clear-key, contacts multi-candidate/conflict dispatch and Alt+B rebind, release-gate truth fixes / real dist-chunk smoke / down-only baselines and artifact-meta checks.

## Previous Release · v2026.12.20 (2026-12-16)

> Single-repository hotfix (the other seven plugins stay on `2026.12.19`): fixes desktop explicit two-column wide cards where long-document thumbnail content stretched cards into hundreds of pixels of blank space.

- **Fixed wide-card thumbnail height**: `.sw__grid--wide-cards .sw__card .sw__thumb` changes from `height: auto` to a fixed `112px` (`height/min-height/max-height` all `112px`), so the 800px document clone, which is only visually scaled via `transform`, can no longer stretch the card by its unscaled layout height. In a 1440-wide static fixture with long content the card height drops from about 1530px to 114px (including 2px border), keeping the right-side title/path centered; regular columns and 390 mobile card rules are unchanged.
- **Regression tests**: `tests/wave2-speed-20261216.test.cjs` locks the wide-card thumb to a fixed height and forbids reverting to `height: auto`; a Chromium static DOM long-document fixture also verifies the controlled card height.
- **Gates**: `tsc --noEmit` 0, `webpack --mode production` PASS, `check:bundle` PASS (360,191 B gzip ≤ 367,728 B ratchet, 7,537 B headroom), `siyuan-compatibility-probe` plain Node PASS, `quality:audit` / `integration:audit` / `desktop:acceptance` all pass, full `tests/run-tests.cjs` passes; Linux CI must backfill readiness and sidecar release hashes.

## Previous Release · v2026.12.19 (2026-12-16)

> Follows v2026.12.18 with the unified `2026.12.19` release across all 8 plugins. This release delivers wave-2 stability fixes (visible notebook/document-set failures, document-set limit rejection, device-local cache, D5 default shortcut `⌥⇧R`, hygiene hardening), the desktop 1440 wide-card giant-title fix and Lv Compass D4 sync.

- **Visible notebook/document-set failures (M-14/SPEED-01)**: `loadNotebooksDetailed` validates HTTP 2xx, `json.code===0` and that `data.notebooks` is an array; business failures/malformed payloads return `failed:true` while keeping the last successful cache and encrypted-state snapshot; document-set preflight reads JSON and only `code===0` yields available/missing, everything else is unknown.
- **Document-set limit rejection (M-13/SPEED-02)**: saving more than 40 entries or 24 sets now returns `rejected` without changing or writing the existing sets; save/quick-save/import show explicit notices and keep the existing sets; load-time truncation notifies once without writing back; the list shows `N/40`; config-pack import returns `dropped`.
- **Device-local cache (sync P1)**: `sw_mru`, open/closed history and thumbnail cache move to `localStorage` (`siyuan-speed-switch:local:` prefix), migrating once from legacy petal files and cleaning them up; if `localStorage` is unavailable the old storage is used as fallback without data loss.
- **D5 default shortcut handover**: the default key changes to `⌥⇧R` (`⌥⇧S` returns to Lv Common); only historical defaults `⇧⌥S`/`⌥⇧S` are migrated with a one-time notice and custom bindings are kept; settings text, zh/en i18n and e2e expectations are synced.
- **Desktop wide-card giant-title fix**: at desktop 1440 the switcher's wide cards switch to a horizontal layout (left thumbnail 38%/≥200px + right 15px title/updated time/path summary) with thumbnail scale capped at 0.46; regular columns and 390 mobile stay unchanged (addresses Sun Kun's msg#14751).
- **Hygiene hardening**: snippet-import merge keeps `disabledInPublish` monotonic; block-ref copy escapes anchors; penetration SQL uses `LIKE ... ESCAPE '\'` for `\ % _` and drops the silent 64-char truncation; confirm dialogs add `alertdialog`/`aria-describedby`/default focus on Cancel/Tab trap; `docSearchSourceTitle` wording becomes "Title match"; device-local `loadData` no longer writes null when missing and browser smoke injects the log gate; wide-card rules use spacing tokens.
- **Base sync**: syncs lv-kit Compass D4 (quick-bar confirmation, notice-count clear confirmation, search-scope truncation notes).
- **Gates**: `tsc --noEmit` 0, `webpack --mode production` PASS, `check:bundle` PASS (360,430 B gzip ≤ 367,728 B ratchet), `release:check` PASS, full tests 4,342 passed 0 failed (1 skipped), targeted version/hash/readiness/quality 33/33 passed; Linux CI must backfill readiness and sidecar release hashes.

## Previous Release · v2026.12.18 (2026-12-15)

> Follows v2026.12.17 with the unified `2026.12.18` release across all 8 plugins. This release delivers the topbar close-button safe area (SP4), search consistency and mobile state retention (LQ1), second-row surface navigation with migration notices (LQ2), root changelog archiving (LQ3), retired-interface capability negotiation (GH3), the CJK font gate (GH5) and lv-kit sync. LP5 (low-frequency workbench chunk split) is blocked and not part of this release.

- **Topbar close-button safe area (SP4)**: avoids the SiYuan 3.9 WCO window controls with a 16px minimum right inset excluding the sidebar, eliminating overlap with the topbar close button.
- **Search consistency (LQ1)**: number shortcuts only pick rows by `data-sw-digit` inside the result grid (doc, snippet and hierarchy grids all carry `.sw__doc-grid`, no more whole-surface DOM indexing); up/down navigation and wrap-around use `docResultRows`; every query change starts a new preview epoch and stale responses are dropped without clearing user-pinned previews; on mobile, failed opens keep the overlay, query, selection and focus for in-place retry, close only on success, and a failed block locate no longer reports the document open as failed.
- **Narrow-screen navigation under migration notices (LQ2)**: while a platform surface dialog is open, `body` carries a reference-counted `sw-platform-dialog-open` marker and the ≤640px notification dock switches back to bottom placement; at 560/390 the migration notice stays visible while the second-row surface navigation is clickable, Esc closes the notice without closing the surface, and the real mobile switcher participates with an unload-time counter reset.
- **Root changelog archiving (LQ3)**: the root `CHANGELOG.md` v2026.12.17 heading is promoted from an unreleased title to the official `v2026.12.17（2026-12-17）`, matching `docs/CHANGELOG.md` / `docs/CHANGELOG.en-US.md`; documentation only, no change to already-published tags or packages.
- **Retired-interface capability negotiation (GH3)**: `RAIKIRI_CAPABILITIES` drops `registerHomeModule` in favor of `homeModule.retired` and adds `hasCapability(name)`; `registerHomeModule` keeps its explicit `HOME_SURFACE_RETIRED` rejection; providers negotiate via shared `registerRaikiriModuleSafely` with idempotent registration per moduleId.
- **CJK font gate (GH5) & 3.8 notice (GH6)**: CI and release install Noto CJK and run `scripts/gh5-font-evidence.cjs` to record font hits and 390×844 screenshots; Settings → Journal shows the encrypted-notebook limitation notice on 3.8 hosts while 3.9 hides it and behaves unchanged.
- **Base kit (lv-kit) sync**: LP1 restore preview locking with SHA-256/version/generation checks, LP2 single visible mixed-install entry, LP3 layered dismiss/IME/focus restore/390 44px/Android back/confirm visibility with the dedicated `.lv-kit-dialog` namespace, LP4 chunk failure isolation and per-chunk retry with idempotent safe-mode recovery, GH6 Doctor credential redaction and `./lv-safe-mode` test counterproof; the production module graph stays at 144.
- **Gates**: `tsc` / `repro:audit` / `check:bundle` (357,837 B ≤ 400,000) / full tests / `release:check` / `quality:audit` / `integration:audit` / `current-status:audit` / smokes all pass.

## What's New In v2026.12.17 (2026-12-17)

> The unified 8-plugin stable release with a feature freeze: OPT-09 L0 hemostasis and module-graph cleanup, Wave 1b EN-wire, the OPT-11a mobile interaction polish and OPT-11b i18n compatibility. The production module graph is 144 (limit 144) and gzip is 355,668 B (limit 400,000).

- **Module graph and base (OPT-09)**: eight domain re-export barrels and three dead files are retired, taking the production module graph from 154 to 143; the legacy persisted `secondPanel:"⌥⇧P"` is cleared so the hotkey returns to SiYuan's native command palette (history defaults only, never user overrides); unload now clears the 80ms thumbnail-cache debounce and pending write batches.
- **L0 data hemostasis (OPT-09)**: SQL goes through one `sqlLiteral()` (single quotes doubled, NUL stripped) for box/content/id; the encrypted-notebook badge in global search gains a render-generation guard that drops stale in-flight responses; the Agent workspace-plan receipt gains a bounded `writeSummary` (how many steps, where, TTL, read-only) with a same-source log before execution.
- **EN-wire (EN-01/04)**: registers the read-only `speed-switch.storage` health check (storage schema and document-set count); `lsNotebooks` encryption state is retained in `notebookAccessById`, and encrypted notebooks are disabled with a Chinese reason in the default-journal dropdown through the shared `annotateNotebookOptions`. EN-03 is intentionally left empty: the only bulk entry point is `lvSnapshotVault`'s own `importMerge`, and calling vault backup from inside the vault adapter is self-referential, which breaks the `snapshot-vault-wave2` contract in tests, so it stays unwired under the "do not break existing contracts" rule.
- **Mobile interaction polish (OPT-11a)**: 20 `vh` values across 6 style files gain a `dvh` fallback (desktop unchanged); 390-wide primary touch targets reach 44×44 (setting rows 36/42 → 44); a new `isFramelessWindowHost()` capability check replaces 2 UA sniffs (3 call sites); 2 non-equivalent platform checks stay and are listed separately.
- **i18n compatibility (OPT-11b)**: dist emits the four locales `zh-CN/zh_CN` and `en/en_US` (byte-identical aliases from a single source), `plugin.json` gains `zh_CN`/`en_US`/`en` keys, and the seal whitelist stays a strict 21 → 23.
- **Gates**: `tsc` / `repro:audit` / `check:bundle` / the full test suite / `release:check` / `quality:audit` / `integration:audit` / `current-status:audit` / smokes all pass; module graph 144 and gzip 355,668 B.

### v2026.12.14 Release Content

- **3.9 encrypted-notebook source badges**: global document-search results that belong to an encrypted notebook (including an unlocked one) get a "🔒encrypted" badge; the notebook filter marks encrypted notebooks with a lock icon and explains when locked notebooks are excluded from the global search.
- **Journal / quick-capture fail-closed**: creating or opening today's journal, quick-capture landing, and workspace-plan update/create/append all pass the unified encrypted-notebook admission; a confirmed encrypted notebook means no write endpoint is called and a readable reason is shown.
- **Shared gate for notebook origin**: block-to-notebook lookups and notebook lists go through the lv-kit contract-A gate, while read failures stay fail-open so one failed read does not block normal notes.
- **Budget docs aligned**: ROADMAP and the bundle-headroom contract now cite the current ADR 0573 budgets (2295 / 1360 / 705 KiB), removing the conflict with `release-readiness-metrics.cjs`.
- **Mobile entry base fix**: the lv-kit `lv-notice-kit` root-cause fix for the mobile launchpad entry is synced into this repository (across all 8 plugins).
- **Version and docs**: README / ROADMAP / bilingual CHANGELOG now cite `2026.12.14`.

### v2026.12.13 Release Content

- **Unified 2026.12.13**: all 8 plugins in the ecosystem share this version; this repository has no feature changes and fully carries over the 2026.12.12 work (AI wait/failure handling, a visible reason when the send button is disabled, and lv-kit protocol v2).
- **No more "AI standing by" when AI is not configured**: waiting now uses a 30s idle timeout (any streaming event resets it, so long answers are no longer killed by a fixed total deadline), and a host response of HTTP 200 with a business failure ("not configured" / "not enabled") is reported as AI unavailable immediately instead of waiting for the timeout.
- **Disabled send button states why**: the button explains the reason (for example an unchecked consent box) instead of looking like AI is still thinking.
- **Clearer copy**: the AI-unavailable and idle-timeout messages are aligned across Chinese and English, and retry is available right after a failure.
- **3.9 compatibility note**: documented that the 3.9 compatibility layer currently maps only "quick cards"; restoring the badge requires moving to the V2 endpoint and regenerating the contract fixture.
- **Ecosystem base (lv-kit)**: AI routing moves to protocol v2 with one shared router instance per page; the overall wait is now a real hard budget instead of open-ended waiting; a new read-only destination preflight shows each plugin's real first hop and whether data leaves the device; tier 5 is fixed to the "offline rule draft" label; tier copy drops over-promises (tier 4 documents ~45s per call and a 100/day cap).

![Live Demo](assets/demo-siyuan-speed-switch.webp)

> 📺 Full interactive guides & HD video walkthroughs: [Lv Speed Switch Official Docs](https://docs.68298100.xyz/10-雷切/10.1-雷切-介绍篇) · [Ecosystem Integration Guide](https://docs.68298100.xyz/40-插件联动指南)

<details>
<summary>View Previous Release Highlights (v2026.12.3 and earlier · Full history in <a href="./CHANGELOG.md">CHANGELOG.md</a>)</summary>

- **v2026.12.3 (2026-12-02)**: Ecosystem 2026.12.3 hotfix — cross-version `lv-kit` style isolation and Compass self-healing.

- **v2026.12.2 (2026-12-02)**: Ecosystem Wave 1B zero-copy snippet stack assembly (`((id))` / `{{SELECT}}`, retired in a later release), `doc#59` minimalist notifications, and 7 Compass fixes.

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
3. **Act**: Press `Enter` to jump to the target note, press `Ctrl+K` (or `⌘K`) to open the Action Palette; after selecting text in the editor, the Floating Ball also surfaces context actions for quick capture, collection, or card creation.

---

## 🌟 Three Core Work Surfaces & Key Features

| Surface | Core Purpose | Form Factors & Capabilities |
| :--- | :--- | :--- |
| **Surface 1: Switcher** | **Where to go**: Instant filtering of open tabs, favorites, recently closed notes, and deep block search with a 34% reading preview pane. | Fullscreen/Adaptive Dialog, Right Sidebar Dock, Mobile Sheet; Pinyin initials, path acronym scoring, penetration search, and Action Palette. |
| **Surface 2: Snippet Studio** | **What to customize**: Sandboxed CSS/JS snippet manager (76 built-in + 26 curated community snippets, 102 total) paired with an AI assistant. | Desktop studio; line numbers, bracket diagnostics, zero-dep CSS formatter, recycle bin, and Style Settings. |
| **Trigger: Floating Ball (FAB)** | **Everywhere accessible**: Edge-docked global trigger on desktop and mobile that promotes context-aware actions based on active editor selection. | Free placement or edge snap, 4-way flick gestures, single/double-tap/long-press bindings, 1–9 digit slots, and mobile swipe isolation (`data-prevent-swipe`). |

> Note: The legacy standalone Bento Widget Workbench was retired in v0.48.97 (Plan A) and consolidated into Lv Compass.

### Feature Highlights
1. **Deep Penetration Search & Secondary Action Palette (`Ctrl+K` / `⌘K`)**:
   - Prefix routing for `:heading` (or `@heading`), `^block`, `#tag`, `!bookmark`, `-task`, `>command`, and `?` symbol navigation CheatSheet guide; click an active mode pill again to reset the prefix;
   - Press `Ctrl+K` or `⌘K` on any item to open the Action Palette for right/bottom split opening, block link/Markdown link copying, saving open tabs as a Document Set, or exporting an outline mindmap;
   - **Stepped Escape**: First `Esc` clears query text while keeping the mode prefix, second `Esc` clears the prefix, and third `Esc` closes the dialog.
2. **Named Document Sets & Controlled Agent Context**:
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
| `Home` / `End` / `PgUp` / `PgDn` | `Home` / `End` / `PgUp` / `PgDn` | Switcher / FAB drawer | Jump to first/last card or navigate by page |
| `1 ~ 9` | `1 ~ 9` | Switcher / FAB drawer | Activate candidate 1 through 9 directly |
| `Ctrl + S` | `Cmd + S` | Snippet Studio (Editor) | Save current snippet draft |
| `Ctrl + Shift + D` | `Cmd + Shift + D` | Snippet Studio | Run snippet diagnostics |
| `Ctrl + Z` / `Ctrl + Y` | `Cmd + Z` / `Cmd + Shift + Z` | Snippet Studio (Editor) | Undo / Redo code edits |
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
| **6. Floating Ball** | Desktop/Mobile switches, edge snap, tap/double-tap/long-press/flick bindings, 1–9 slots | `Off (first-use guide)` | Live-preview and bind gestures, appearance, and versioned JSON import/export; no screen edge is occupied until enabled. |
| **7. Document Sets** | Create, overwrite, rename, diff history, restore preview, Essentials auto-open | `On-demand` | Manage workspace tab snapshots with JSON backup and Markdown restore reports. |
| **8. Journal** | Default journal notebook selection and creation behavior | `Prompt on first use` | Target notebook for daily notes, today's tasks, and quick capture. |
| **9. Mobile** | Card columns (Single / Double / Auto), mobile thumbnail height (48–200px) | `Auto / 80px` | Enforces ≥44px touch targets and safe-area insets on mobile screens. |
| **10. Storage** | Usage bars for 18 storage keys, schema health, Config Pack import/export | `Local storage` | Inspect storage quota, migration health, and apply selective Config Pack restores. |
---

## ❓ Frequently Asked Questions (FAQ)

### Q1: Why does pressing `Ctrl+P` open SiYuan's built-in search instead of Lv Speed Switch?
- **Answer**: To avoid conflicting with SiYuan's native global search (`Ctrl+P`), Lv Speed Switch uses **`Alt + Shift + S`** (`Option + Shift + S` on macOS) for the Switcher by default. You can customize any shortcut in SiYuan `Settings` → `Keymap` → `Plugin`.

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
| **Lv Speed Switch** | Instant tab switcher, snippet lab, and FAB | [`siyuan-speed-switch`](https://github.com/xiaolv-suite/siyuan-speed-switch) |

---

## 🛠️ Release Checklist & Verification

The project enforces strict local-first verification and a comprehensive Release Checklist:
- Run `pnpm run verify:release` for TypeScript type checks, reproducible dual-build audits, unit/contract tests, and smoke tests;
- The test runner automatically discovers all `*.test.cjs` files across the repository;
- Production build output includes `dist/` and the offline archive `package.zip`;
- Host compatibility verification across desktop and mobile platforms (browser emulation is a structural smoke test, not Android acceptance);
- Formal published candidate builds must satisfy all offline gating tests and retain the previous rollback archive before sealing.

> The current version is `v2026.12.34`
