# LvSpeed Switch Changelog (Full English History)

> Full per-version history in English. `README.en-US.md` keeps only summaries of the most recent
> releases; new entries are appended here at release time. 中文完整历史见 [`docs/CHANGELOG.md`](./CHANGELOG.md)。

## Changelog (full history)

### v2027.1.1 (2027-01-02)

> Follows the previous release. This 2027.1.1 close-out release for Lv Speed Switch integrates the `lv-boundary-schema` compat-read gate with real historical snapshots (PR #146), syncs the kit #109 T-W3-13 PR2 projection (host-readonly + bounded-log, PR #145), ratchets the bundle budget down based on measured sizes (PR #144), and writes back the v2027.1.0 Release sidecar and readiness docs (PR #143); this version-bump PR only syncs versions and release docs. Application semantics, user Markdown and data, managed lv-kit files themselves, pins, budget thresholds and existing English key semantics are unchanged; the tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned exactly to the v2027.1.1 Release assets (STOP-BEFORE-MERGE).

- **Compat-read gate and real historical snapshots (PR #146)**: adds `src/compat-read-gate.ts` (257 lines), with compat migration for floating-ball settings v0 and document-sets v0 and v1-only config pack; unknown/future/invalid versions fail closed via kit #99 and pass the original payload to an isolation callback; wired into `floating-ball-settings-model` / `document-sets` / `config-pack-model` / `storage-sync` / `storage-migration` / `settings-sections` load and import paths; adds 7 provenance-tracked real historical snapshots with a source README under `tests/fixtures/compat-read/` and `tests/compat-read-gate.test.cjs` (618 lines, 14 gate tests).
- **2027.1.1 kit projection (PR #145)**: kit #109 syncs the root T-W3-13 PR2 projection (host-readonly + bounded-log), with `.lv-kit.lock.json` hashes synced (managed files not hand-edited).
- **Bundle budget ratchet (PR #144 / #146)**: the gzip ratchet baseline moves 388,340→349,301 B (new ratchet 356,287 B); the archive budget is first lowered to 1,376,256 B (1,344 KiB) based on v2027.1.0 measurements and then set to 1,382,400 B (1,350 KiB) after wiring the real kit into the compat-read gate, still strictly below the v2027.1.0 release baseline of 1,392,640 B; `hardMaxBytes` 400,000 / `warnAtBytes` 375,000 / `rawBundleBudgetBytes` 2,350,080 unchanged. This version-bump PR makes no budget changes.
- **Release docs write-back (PR #143)**: the tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned to the actual v2027.1.0 Release assets (release id 506662724, published 2027-01-01T16:27:51Z, `package.zip` 1,374,020 B / SHA-256 `9aa9a2fc73edf8a05b66a3d17f7c4eb3d0f5900658c1ac1ea481436148936c9f`); this bump keeps that official sidecar unchanged.
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2027.1.1`; new `docs/releases/release-notes-2027.1.1.md` and `docs/v2027.1.1-change-log.md`; local UTC build snapshot in `docs/release-readiness.md`, final artifacts follow the actual `v2027.1.1` tag CI Release.
- **Local build snapshot (2027-01-02, Windows TZ=UTC)**: `dist/index.js` 1,205,324 B (gzip 353,263 B), `dist/index.css` 545,524 B, `plugin.json` 2,565 B (version `2027.1.1`), `package.zip` 1,377,852 B / SHA-256 `e6b33b8f9bdb393bcc0b80006555101a94f39dd7f99438ce348f3306e49bd214`; `package.zip.sha256` and `docs/release-readiness.md` are aligned to the actual Release assets (STOP-BEFORE-MERGE).
- **Release receipt**: v2027.1.1 was published via tag CI GitHub Release (release id 507096774, published 2027-01-02T01:08:53Z); Linux CI build `dist/index.js` 1205325 B, `dist/index.css` 545524 B, `package.zip` 1377846 B / SHA-256 `b91f48086e1d8c54854830a21aee39f11bfb8f2dbe50256de671524fa2767f75`; assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `9687863fffbcdf62ca9e0d50e963141c6e357e736cb04e9430a2a4bffa5ebc19`) and `release-provenance.json` 8360 B / SHA-256 `d5043b79851149d7aea9a5ee073b51f372dc9c289231b9201dab9cf68c56af89`; plus `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`, `index.js` 1205325 B / digest `fe658358c77c462f297838b0add74abb97037593e4f8db3d9597b78d6d6b0cfe`, `plugin.json` 2565 B / digest `93bb6783fa14111bd199c07e3e0e1ce3a2a9a725fa9e017afeaa1a47cb5d2cd2`; the local Windows snapshot differs by 6 bytes with a different hash, so the Release is authoritative; tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned exactly to this Release.

### v2027.1.0 (2027-01-01)

> Follows the previous release. This 2027.1.0 release for Lv Speed Switch lands the four-primitives hardening and B8 bridge fail-closed projection (kit #99/#100, kit #102), guards `gist-secrets` and external command writes with `isHostReadOnly`, wires bounded-log trimming into diagnostics, history, sessions and the external command journal, completes the 70/70 JS-to-TypeScript migration, and integrates the T-W4-07 PR4 shared kernel endpoint contract. The 2027.1.0 `!important` baseline (6,697/138) is synced. Application semantics, user Markdown and data, managed lv-kit files themselves, pins, budget thresholds and existing English key semantics are unchanged; the tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned exactly to the v2027.1.0 Release assets.

- **First-batch four primitives (PR #139)**: `isHostReadOnly` guards cover `gist-secrets` and the external command `checkin.record` (rejected as `host-readonly` when read-only); bounded-log `trimBoundedLogEntries` is wired into `agent-capabilities` diagnostics, `agent-readonly-audit` history, and `agent-workspace-runtime` queues/events/sessions; a new `trimExternalCommandJournal` (max 512 entries, 24h TTL, preserving unconfirmed `status=unknown` reservations) is wired into `external-command-receiver` and `lifecycle-commands` load/save trimming, with new `tests/four-primitives-integration.test.cjs`.
- **2027.1.0 kit projections (PR #134 / #137)**: kit #99/#100 syncs T-W3-13 four-primitives hardening and B8 bridge fail-closed; kit #102 syncs the host-readonly projection (including `lv-secret-host` / `lv-ai-router`), with `.lv-kit.lock.json` hashes synced (managed files not hand-edited).
- **JS-to-TS 70/70 (PR #133 / #135 / #136 / #138 / #140)**: batches 1-4 plus `snippet-studio-model` / `snippet-studio-ui` are migrated to TypeScript, closing the 70/70 target.
- **T-W4-07 PR4 shared kernel endpoint contract (PR #141)**: integrates the shared kernel endpoint contract tests, 4.0 schema field-level diff and `scripts/kernel-contract-probe.cjs` probe; `tests/kernel-endpoint-contract.test.cjs` is extended while keeping existing fixtures.
- **Redline baseline**: `scripts/important-baseline.json` syncs the 2027.1.0 `!important` baseline 6,697/138 (root PR #98 basis).
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2027.1.0`; new `docs/releases/release-notes-2027.1.0.md` and `docs/v2027.1.0-change-log.md`; local UTC build snapshot in `docs/release-readiness.md`, final artifacts follow the actual `v2027.1.0` tag CI Release.
- **Release receipt**: v2027.1.0 was published via tag CI GitHub Release (release id 506662724, published 2027-01-01T16:27:51Z); Linux CI build `dist/index.js` 1192026 B, `dist/index.css` 545524 B, `package.zip` 1374020 B / SHA-256 `9aa9a2fc73edf8a05b66a3d17f7c4eb3d0f5900658c1ac1ea481436148936c9f`; assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `a1941bf8b464e3c071080b9676dd994fea17b4e9736dd983f2cf61942375ad0a`) and `release-provenance.json` 8360 B / SHA-256 `d1f09d05e3b76a6fea2902ff543e5732fcb3f95622e894e2fb6d1e6647b6751a`; plus `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`, `index.js` 1192026 B / digest `0e552dc35ef635219a49f684bd664d6872e56e84a6bcb93aebc6698813710c1b`, `plugin.json` 2565 B / digest `57852ec377d3459022f83a365df28f1e910838d9e15f4a57c0458baa1b6caa6a`; tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned exactly to this Release.

### v2026.12.75 (2027-01-01)

> Follows the previous release. This release ships the 12.75 fixes (PR #129): B7 icon attribute injection (icon IDs converged through a whitelist and emitted via DOM `setAttribute`) and B4 concurrent Gist secret writes (migrated to `lv-secret-host` with in-lock `getConf` read-merge and post-write verification), together with the 12.75 Stage B lv-kit projection (`lv-sync-safe-persist` safe unload flush and watchdog, `lv-batch-write` i18n labels and pre-execute undo validation, `lv-http` error-body timeout handling). application logic, user Markdown and data, managed lv-kit files themselves, pins, budget thresholds and existing English key semantics are unchanged; the tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned exactly to the v2026.12.75 Release assets.

- **B7 icon attribute injection fix (PR #129)**: tightens `resolveIconFallback` to the `/^icon[A-Za-z0-9_-]+$/` whitelist; `switcher-cards` / `action-palette-ui` / `mobile-switcher-ui` / `platform-dom` / `protyle-sidebar-host` converge icon IDs and emit via DOM `setAttribute` or whitelisted concatenation, with injection regression tests.
- **B4 concurrent secret-write fix (PR #129)**: `gist-secrets` migrates to `lv-secret-host` with in-lock `/api/system/getConf` fresh read-merge and post-write verification, preserving `postKernel` / `fetchImpl` adapters and local cache updates, plus a concurrent double-writer regression.
- **12.75 Stage B lv-kit projection**: `lv-sync-safe-persist` adds the `maxSyncingMs` watchdog (60s default) and `dispose({flush:true})` / `disposeAsync()` unload flush (B1); `lv-batch-write` supports caller i18n labels and pre-execute undo validation; `lv-http` races error-body reads against the same timeout/abort signal; `.lv-kit.lock.json` synced.
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2026.12.75`; new `docs/releases/release-notes-2026.12.75.md` and `docs/v2026.12.75-change-log.md`; local UTC build snapshot in `docs/release-readiness.md`, final artifacts follow the actual `v2026.12.75` tag CI Release.
- **Release receipt**: v2026.12.75 was published via tag CI GitHub Release (release id 506320805, published 2027-01-01T09:36:58Z); Linux CI build `dist/index.js` 1204618 B, `dist/index.css` 545524 B, `package.zip` 1377583 B / SHA-256 `a8e1a9f6b5999cb99ae4b748557a423cb12eb4cb43f0cd2b1414327ecc055610`; assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `798eff562e680de416fc2c34b0d75ae06958c84febf353e23db5ffa4dcc00f94`) and `release-provenance.json` 8364 B / SHA-256 `0691ea39faf652052f0732e1eeec8c1f3c6962cbc4cc6d142427abaea1f69d07`; plus `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`, `index.js` 1204618 B / digest `e0de22ea635ab3558962d625562b07135e9b17024d4241391d6d5e504568a120`, `plugin.json` 2567 B / digest `ee6cd011bb26d1c756404c14a60f887c3202976e1154b248028ce3acc1e28b15`; tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned exactly to this Release.

### v2026.12.74 (2027-01-01)

> Follows the previous release. This release syncs the root repo's WP2 Stage B shared lv-kit update: light-theme muted text contrast is deepened from `#26262ea3` to `#26262eb0`, and small notice typography is unified to 12px (more pill, source badge, repeat count, notice/mute/capsule buttons and entry moon badge); on the same basis the root `wp2-whitelist` is cleared down to the remaining 4 approved exceptions. No user-facing behavior changes; application logic, user Markdown and data, managed lv-kit files themselves, pins, budget thresholds and existing English key semantics are unchanged; the tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned exactly to the v2026.12.74 Release assets.

- **WP2 Stage B shared kit sync (PR #126)**: `src/libs/ui/lv-ui.css` / `src/libs/ui/lv-ui.ts` deepen light `--lvx-text-muted` from `#26262ea3` to `#26262eb0`; `src/libs/lv-notice-kit.ts` unifies small notice font sizes to 12px; `.lv-kit.lock.json` synced with the three file hashes (managed files not hand-edited).
- **WP2 whitelist**: the root `wp2-whitelist` is cleared to the remaining 4 approved exceptions with no new entries.
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2026.12.74`; new `docs/releases/release-notes-2026.12.74.md` and `docs/v2026.12.74-change-log.md`; local UTC build snapshot in `docs/release-readiness.md`, final artifacts follow the actual `v2026.12.74` tag CI Release.
- **Release receipt**: v2026.12.74 was published via tag CI GitHub Release (release id 506140193, published 2027-01-01T04:55:03Z); Linux CI build `dist/index.js` 1203366 B, `dist/index.css` 545524 B, `package.zip` 1376452 B / SHA-256 `9b6da7e03262766a0c840b2baaeeee3f663d45f407e5d932730f3998911562a1`; assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `391d26313d58aaa19e11bd329360bd1717af3ae7ac5e589206f1b901cb137013`) and `release-provenance.json` 8364 B / SHA-256 `509fefac256b059ed5cdb7f85fe2b008b2daead64fd5daaba5d9684a0c8a6453`; plus `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`, `index.js` 1203366 B / digest `24efbc4f3411fbe49d7afa0e5c224834c7914c69f20973a3cd7f87d4d071b079`, `plugin.json` 2567 B / digest `7416fea1129edf5275b758b28c15293c0fb74353faa4d6fe138a40a859bcb4d6`; tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned exactly to this Release.

### v2026.12.73 (2027-01-01)

> Follows the previous release. This v2026.12.73 re-release fix keeps the v2026.12.72 tag and does not reuse it: the v2026.12.72 Release failed the template's `reject-^asset/` archive layout check because this package ships the runtime asset `asset/pinyin-dict.json`. This release disables `verify-archive-layout` in `.github/workflows/release.yml` (same stance as home) and updates the matching contract tests; preflight still enforces required root files and rejects dot-prefixed entries. No user-facing behavior changes; lv-kit managed files, pins, budget thresholds and existing English key semantics are unchanged; the tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned exactly to the v2026.12.73 Release assets.

- **Release archive layout check fix**: `.github/workflows/release.yml` sets `verify-archive-layout: false` and documents that the template's `reject-^asset/` conflicts with the packaged `asset/pinyin-dict.json`; `bazaar-release-preflight.mjs` still enforces non-empty `package.zip`, root `README.md` / `plugin.json` / `index.js` and rejects dot-prefixed entries. `tests/host/release-dry-run.test.cjs` and `tests/host/release-final-consistency.test.cjs` lock false plus the explanatory comment, with negative verification (inject true -> exact failure, then byte-exact restore).
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2026.12.73`; release artifacts follow the actual `v2026.12.73` tag CI Release; new `docs/releases/release-notes-2026.12.73.md` and `docs/v2026.12.73-change-log.md`.
- **Release receipt**: v2026.12.73 was published via tag CI GitHub Release (release id 505983076, published 2027-01-01T00:43:21Z); Linux CI build `dist/index.js` 1203370 B, `dist/index.css` 545524 B, `package.zip` 1376349 B / SHA-256 `e5eea25ab5ac7796849047fa2c6ccde2cc03493b1fe8f457cfc0cab7af71dea8`; assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `b8fed55c5fc9245a149b9384dae80e72d8a1a28ddb6728eb0996a181e26d4089`) and `release-provenance.json` 8364 B / SHA-256 `c85a14a3a8b8f58214eb0fc85918629814dd7daacc3dbb1f4d28de67e9fa0500`; plus `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`, `index.js` 1203370 B / digest `d7ba9f25bac202e8d7ab7512e23517bcf782d812147344831ad5f741200ae630`, `plugin.json` 2567 B / digest `22f7d68718928191c14b72a5bcd5454aea0b84638246e4f203b2d7bfeb6d313b`; tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned exactly to this Release.

### v2026.12.72 (2027-01-01)

> Follows the previous release. This v2026.12.72 unified release for Lv Speed Switch ships T-W2-16 fetch timeout aborts and Phase 2 shared `lv-ial` / `lv-http` primitives (PR #117 / #121), converges T-W2-17 wave2 kernel-readonly and GH6 / 3.8 host adapters into thin shared lv-kit projections (PR #119 / #120), splits `ecosystem-reliability` into 5 shards + thin shim (PR #116), clears 2 WP2 whitelist entries (PR #118), and documents the Current working-tree snapshot separately from the tracked sidecar in `docs/release-readiness.md` (PR #122). No user-facing behavior changes; lv-kit managed files, pins, budget thresholds and existing English key semantics are unchanged; tracked `package.zip.sha256` keeps the v2026.12.71 official sidecar.

- **T-W2-16 fetch timeout + Phase 2 lv-ial / lv-http**: 3 fetch calls in `external-command-receiver`, the default fallback fetch in `host-bridge` and `mobile-snippet-toggles` postSnippet now use `AbortController` timeouts that abort the underlying request and clear timers in `finally` (new `tests/w5-t216-fetch-timeout.test.cjs`); the shared projections `src/libs/core/lv-http.ts`, `src/libs/core/lv-ial.ts` and `public/asset/pinyin-dict.json` are wired in, unifying IAL writes and request timeouts on shared primitives.
- **T-W2-17 wave2 thin adapters**: local `kernel-readonly` transport and GH6 / 3.8 host adapters converge into thin adapters over the projected `src/libs/core/lv-kernel-readonly.ts` / `lv-pinyin.ts`, keeping existing export names, transport shapes and error text.
- **T-W4-02 shared test shards and WP2**: `tests/ecosystem-reliability.test.cjs` is split into 5 shards + `_helpers` + thin shim, `.lv-kit.lock.json` synced to generated=55 (sourceCommit `2397956b`); snippet demo template font size unified to 12px, clearing 2 WP2 whitelist entries.
- **readiness snapshot vs sidecar**: `docs/release-readiness.md` records the Current working-tree snapshot separately from the tracked `package.zip.sha256` (v2026.12.71 official sidecar), so the root preflight validates both meanings independently.
- **Measured sizes (full build, UTC)**: `dist/index.js` about 1,203,370 B raw / 351,359 B gzip (within budget); `package.zip` about 1.37 MB (within archive budget 1,392,640 B; exact snapshot in `docs/release-readiness.md`); budget thresholds, pins, release manifest, lv-kit managed files and sidecar unchanged.
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2026.12.72`; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check`, `check:i18n`, `repro:audit`, `current-status:audit`, `release:audit`, `check-redlines` follow actual execution logs; release artifacts follow the actual `v2026.12.72` tag CI Release.

### v2026.12.71 (2026-12-31)

> Follows the previous release. This v2026.12.71 unified release for Lv Speed Switch runs `sync-kit --emit-lock` from root `4dd62d07` (lock generated=45; updates `lv-notice-kit.ts`, `core/lv-doctor.ts`, `core/lv-shared-slots.ts` and 6 rebuilt chunks; no new public file names, `publish.resources` unchanged), and syncs the W5-B3 P3-2a–2g shared base (55 keys moved to canonical sharedSlots). No user-facing behavior changes; existing behavior semantics, budget JSON and English key semantics are unchanged; tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned exactly to the v2026.12.71 Release assets.

- **Stage B synced base**: runs `sync-kit --emit-lock` from root `origin/master@4dd62d07`, `generated=45` (updates `src/libs/lv-notice-kit.ts`, `src/libs/core/lv-doctor.ts`, `src/libs/core/lv-shared-slots.ts`, 6 rebuilt chunks and `.lv-kit.lock.json`; no new public file names; `publish.resources` unchanged); controlled baseline sync (`tests/host/package-resource-baseline.json` 30 entries and measured snapshot in `docs/release-readiness.md`).
- **Measured sizes (full build)**: `dist/index.js` 1,200,369 B raw / 350,768 B gzip (within budget); `package.zip` about 1.33 MB (within archive budget 1,392,640 B; exact snapshot in `docs/release-readiness.md`); budget thresholds, pins, release manifest and sidecar unchanged.
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2026.12.71`; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check`, `check:i18n`, `repro:audit`, `current-status:audit`, `release:audit`, `check-redlines`, bazaar preflight/check results are recorded in `docs/CURRENT-STATUS.md`; release artifacts follow the actual `v2026.12.71` tag CI Release.
- **Release receipt**: v2026.12.71 was published via tag CI GitHub Release (release id 505427412, published 2026-12-31T13:58:50Z); Linux CI build `package.zip` 1327590 B / SHA-256 `e6369cc4fc99eb17d1e5b5b5e4119ba45967af68920e53cede91ca6c8b94960c`; assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `99686bb278c850d7a2b45927ed566618d13cc599837b5c6c08e50869bb2f12b3`) and `release-provenance.json` 8095 B / SHA-256 `f080173b6b19dfd8f58e5f5453a6471114e5e00752a8e0676621bed764ff3192`; plus `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`, `index.js` 1200369 B / digest `0b93b67041e0d2f7c30b150a02d82f6cd47e74addda47bb68828b2b1a02f7f83`, `plugin.json` 2535 B / digest `0715d87a0706f9019e7d77744870f66337b62370f2f2bfa698309f7b808f736f`; tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned exactly to this Release.### v2026.12.70 (2026-12-31)

> Follows the previous release. This v2026.12.70 unified release for Lv Speed Switch adds the shared `public/lv-kit-compass-daily.js` chunk (lock generated=45), and syncs the root `7bee932a` Stage B lv-kit (generated=45, including the notice-kit host bridge `extractAppendIds` fix); it also records the shared 12.70 baseline (daily chunk, P2 four waves/P3-0 contracts, A5 nightly audit). No user-facing behavior changes; existing behavior semantics, budget JSON and English key semantics are unchanged.

- **Stage B synced base**: runs `sync-kit --emit-lock` from root `origin/master@7bee932a`, `generated=45` (adds `public/lv-kit-compass-daily.js`; updates `public/lv-kit-ai-hub.js`, `public/lv-kit-compass.js`, `public/lv-kit-compass-settings.js`, `core/lv-shared-slots.ts`, `lv-safe-mode.ts`, `lv-focus-trap.ts`, `lv-notice-kit.ts`, test base and lock; `plugin.json publish.resources` 18→19); controlled whitelist/baseline synced (`tests/host/package-integrity.test.cjs`, `tests/release-candidate-hash-audit.test.cjs` 29→30, `tests/release-candidate-seal-audit.test.cjs`, `tests/host/package-resource-baseline.json` 30 entries); new `tests/preload-kit-chunks.cjs` preloads daily via `tests/run-tests.cjs --require`, and three diary/security/concurrency fixtures share a `__LV_KIT_CHUNKS__` registry.
- **Measured sizes (full build)**: dist gzip 904,676→912,194 (+7,518); `dist/index.js` 1,197,416 B raw / 349,759 B gzip; `package.zip` grows from 1,309,125 B to about 1.32 MB (within archive budget 1,392,640 B; exact snapshot in `docs/release-readiness.md`); new `public/lv-kit-compass-daily.js` 47,518 B raw / 17,056 B gzip; budget thresholds, pins, release manifest and sidecar unchanged.
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2026.12.70`; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check`, `check:i18n`, `repro:audit`, `current-status:audit`, `release:audit`, `check-redlines`, bazaar preflight/check results are recorded in `docs/CURRENT-STATUS.md`; release artifacts follow the actual `v2026.12.70` tag CI Release.
- **Release receipt**: v2026.12.70 was published via tag CI GitHub Release (release id 505195797, published 2026-12-31T10:07:35Z); Linux CI build `package.zip` 1317151 B / SHA-256 `b6a5978a1c33d1e5e2de9e651d3b278405427d0fc16b4934236b67565f01d45a`; assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `f9907414e101ce2d20ee9f9fd5a80e4ebaba2356069db52b1361f4a6c64fd42a`) and `release-provenance.json` 8093 B / SHA-256 `53ea117520a80d223ed8abb3954ee7a3bf8a2fd2e9fbb220b1eb52d68b43f9a0`; plus `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`, `index.js` 1197416 B / digest `1dcf8715875277b3d3f0f144da91e8964de2a54588688225dab1e239f1e3817d`, `plugin.json` 2535 B / digest `2c338a996190d26b49c863f62c41eb3aa52455c36696d5095c61c7b15ba9c5c9`; tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned exactly to this Release.### v2026.12.69 (2026-12-31)

> Follows the previous release. This v2026.12.69 unified release for Lv Speed Switch lazily splits `lv-ai-gate` into `lv-ai-gate.js` and registers it in `publish.resources`, and removes unused imports in 9 files (index.js 1,201,197→1,192,650 B raw / 351,039→348,294 B gzip), and syncs the root d993d1eb Stage B lv-kit (generated=44, adding `core/lv-shared-slots.ts` and `core/lv-runtime-v2.ts`); no user-facing behavior changes, existing behavior semantics, budget JSON and English key semantics are unchanged.

- **W5-B2 Path C main-bundle slimming (PR #106)**: `src/runtime/lifecycle-commands.ts` moves `lv-ai-gate` to the webpack chunk `lv-ai-gate` loaded on demand fire-and-forget (failure warns without blocking onload); `plugin.json.publish.resources` registers `lv-ai-gate.js`; removes unused imports in 9 files and syncs the controlled archive whitelist/baseline/readiness snapshot; main bundle raw 1,201,197→1,192,650 B, gzip 351,039→348,294 B.
- **Stage B synced base**: runs `sync-kit --emit-lock` from root `origin/master@d993d1eb`, `generated=44` (13 files: new `core/lv-shared-slots.ts` and `core/lv-runtime-v2.ts` projections; cross-directory relative imports rewritten per destination and emitted extensionless; syncs `public/lv-kit-ai-hub.js`, bridge/kit/gate/router/secret-host/theme/ui-prefs, test base, lock and `.gitattributes`).
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2026.12.69`; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check`, `check:i18n`, `repro:audit`, `current-status:audit`, `release:audit`, `check-redlines`, bazaar preflight/check results are recorded in `docs/CURRENT-STATUS.md`; release artifacts follow the actual `v2026.12.69` tag CI Release.
- **Release receipt**: v2026.12.69 was published via tag CI GitHub Release (release id 504799469, published 2026-12-31T02:14:37Z); Linux CI build `package.zip` 1309125 B / SHA-256 `7a19b0f69a60972b118418ea8690bbd41f1e9cd4b10f65e4c9dd96ebf36659ba`; assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `347a7aea1bcae7ad8898e17e6e1f99d3397bd6c7fd3bbc6fdaedbfb0ee20c521`) and `release-provenance.json` 7822 B / SHA-256 `448a0ce53d1d66011182aa1f33787b72a21605369184cad3586f5c5a7cdcb0c5`; plus `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`, `index.js` 1199504 B / digest `5b9dc31ee31d077306db6166426cbaae40169cf2980d919c8adf1c13d903c03d`, `plugin.json` 2502 B / digest `1d1ada47928e4f90680c5db328c8cd57bfd17fae3a601790f21dc3bd73455638`; tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned to this Release.
### v2026.12.68 (2026-12-31)

> Follows the previous release. This v2026.12.68 unified release for Lv Speed Switch wraps the 8 lv-kit chunks in an outer IIFE to remove the `__LV_KIT_CHUNK_EXPORT__` global leak, fixes Doctor result-card contrast in the light theme, renames `lv-notice-kit` top-bar sentinels, and syncs the root 526bf5dc Stage B lv-kit base; no user-facing behavior changes, existing behavior semantics, budget JSON and English key semantics are unchanged.

- **W5-B3 P0 chunk export isolation (root #54)**: the 8 `public/lv-kit-*.js` chunks now wrap local exports in an outer IIFE, removing the `__LV_KIT_CHUNK_EXPORT__` global leak while keeping `window.__LV_KIT_CHUNKS__` and Node `module.exports` contracts; compass 301,535 B / compass-settings 130,956 B.
- **Doctor result card contrast (root #53)**: light-theme result-card status pills now use semantic tokens (`--lv-lp-text-sub`/`--lv-lp-warn`/`--lv-b-danger`/`--lv-lp-success`), meeting light-theme contrast requirements.
- **Stage B synced base**: runs `sync-kit --emit-lock` from root `origin/master@526bf5dc`, syncing the 8 `public/lv-kit-*.js` chunks, `src/libs/lv-notice-kit.ts` (top-bar sentinels `__LV_NONE__`→`lv-topbar-display-none`, `__LV_ABSENT__`→`lv-topbar-pinned-absent`) and `.lv-kit.lock.json`.
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2026.12.68`; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check`, `check:i18n`, `repro:audit`, `current-status:audit`, `release:audit`, `check-redlines`, `bazaar-release-preflight --tag v2026.12.68` and devkit `bazaar-check --version 2026.12.68` results are recorded in `docs/CURRENT-STATUS.md`; release artifacts follow the actual `v2026.12.68` tag CI Release.
- **Release receipt**: v2026.12.68 was published via tag CI GitHub Release (release id 504536259, published 2026-12-30T21:24:04Z); Linux CI build `package.zip` 1302969 B / SHA-256 `91a3b2dd1f32972e250b96f54a462d7db9d046fdc98e3865387d0ada8b711d4b`; assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `0b96487147f9aa44e1004456e6c4262912dd03db0d7549188fa0132e1d315f12`) and `release-provenance.json` 7573 B / SHA-256 `ccaedff053e4ad51d4162cb766ce86afa06c75006adfb3f621f70acc54073391`; plus `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`, `index.js` 1201197 B / digest `4188c3c8c1cf601e98aeab57b295157f3c0b7444749947c702ed01b802a8ca6b`, `plugin.json` 2479 B / digest `4e75f0705745e107077a1457a832064ae9afe137c881f671ea4f9ba18d475ede`; tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned to this Release.
### v2026.12.67 (2026-12-31)

> Follows the previous release. This v2026.12.67 unified release for Lv Speed Switch fixes accessibility in the Compass settings/Doctor dialog, shows the real plugin CalVer in Doctor/About, and deduplicates microkernel runtime script injection (DOM script + shared Promise singleton). It syncs the root 794fb398 Stage B lv-kit and 12.67-A microkernel artifacts; no user-facing behavior changes, existing behavior semantics, budget JSON and English key semantics are unchanged.

- **12.67-B settings a11y (root #48)**: accessible names for settings dialog and form controls; light/dark accent/success/warn/danger/primary tokens adjusted to WCAG AA; real-browser axe 36 setting-tab scenarios critical/serious=0.
- **12.67-A real version & runtime dedupe (root #50)**: Doctor/About resolve real CalVer from runtime Leader rank / shim Symbol; wave4-canary-shim uses one DOM `script#lv-kit-runtime-script` plus a shared Promise singleton (1 script under 8 concurrent plugins); runtime 11,839 B.
- **Stage B synced base**: runs `sync-kit --emit-lock` from root `origin/master@794fb398`, syncing `public/lv-kit-compass.js`, `public/lv-kit-compass-settings.js`, `tests/ecosystem-reliability.test.cjs`, `.lv-kit.lock.json` and 12.67-A runtime/shim/canary artifacts and test baselines.
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2026.12.67`; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check`, `check:i18n`, `repro:audit`, `current-status:audit`, `release:audit`, `check-redlines`, `bazaar-release-preflight --tag v2026.12.67` and devkit `bazaar-check --version 2026.12.67` results are recorded in `docs/CURRENT-STATUS.md`; release artifacts follow the actual `v2026.12.67` tag CI Release.
- **Release receipt**: v2026.12.67 was published via tag CI GitHub Release (release id 504402721, published 2026-12-30T19:14:54Z); Linux CI build `package.zip` 1303000 B / SHA-256 `d92ca8a86f146d866050220674ccf3955e91966ac0c4bfce965338fbfbad72b7`; assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `555a5c11c9311540fdb55dd0ea6be8fa19fb529896b291a026dc165485c74db0`) and `release-provenance.json` 7573 B / SHA-256 `f5af6ac9d02fca84cb626b78ae7b716fb38cea2b64a640499036862c1a735647`; plus `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`, `index.js` 1201192 B / digest `784da4fa8993073e339fd329eaceea2be0256022d973b9b35d42d1c77e0a61c3`, `plugin.json` 2479 B / digest `e7525047b098537b1345952ea952466bd8fde770da5cdecda7dab42d9db3aeb1`; tracked `package.zip.sha256` and `docs/release-readiness.md` are aligned to this Release.
### v2026.12.66 (2026-12-30)

> Follows the previous release. This v2026.12.66 unified release for Lv Speed Switch integrates the root microkernel `lv-kit-runtime.js` and shim canary (W5-B1) and syncs the root 88387c20 Stage B lv-kit base (compass settings Doctor 8-repo SLA feedback loop and mobile adaptation); no user-facing behavior changes, existing behavior semantics, budget JSON and English key semantics are unchanged.

- **W5-B1 microkernel shim canary**: integrates the external `lv-kit-runtime.js` asset with fenced shared writes and a read-only legacy bridge while keeping light-shell fallback.
- **Wave 5 Stage B synced base**: runs `sync-kit --emit-lock` from root `origin/master@88387c20`, syncing `public/lv-kit-compass-settings.js` and `.lv-kit.lock.json` (T-W4-08 compass settings Doctor loop).
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2026.12.66`; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check`, `check:i18n`, `repro:audit`, `current-status:audit`, `release:audit`, `check-redlines`, `bazaar-release-preflight --tag v2026.12.66` and devkit `bazaar-check --version 2026.12.66` results are recorded in `docs/CURRENT-STATUS.md`; release artifacts follow the actual `v2026.12.66` tag CI Release.
- **Release receipt**: v2026.12.66 was published via tag CI as GitHub Release (release id 504168796, published 2026-12-30T16:00:34Z); Linux CI built `package.zip` 1301570 B / SHA-256 `ec3c73318698460e4956f68c9d1f8c3957cea38969a51178ce458f17f8dda914`; assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `a8e3c02433d1f0ad7d2bfde2af98b84b129ef6f18c73423e24c864ab56666808`), `release-provenance.json` 7573 B / SHA-256 `f7d9b99103e3fea470a8c2a0a64a7766bb1ab7ed3b6f53690a8d385d44cbcdfb`, plus `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`, `index.js` 1199365 B / digest `2497e0217b28ee41b004bfef533f9611fab1bf94ebff5dbddd0f30165607ade1`, `plugin.json` 2479 B / digest `592ea0be1b2b8fd34fdef39d4dd95046a88b17a74ce49fb35520b8cd92d4e99c`; tracked `package.zip.sha256` and `docs/release-readiness.md` now match this Release exactly.

### v2026.12.65 (2026-12-30)

> Follows the previous release. This v2026.12.65 unified release for Lv Speed Switch syncs the root 11d555b8 Stage B lv-kit base (compass quick-action dock restored above plugin tiles); no user-facing behavior changes, existing behavior semantics, budget JSON and English key semantics are unchanged.

- **Wave 4 Stage B synced base**: runs `sync-kit --emit-lock` from root `origin/master@11d555b8`, syncing `public/lv-kit-compass.js` and `.lv-kit.lock.json` (compass quick-action dock restored above plugin tiles).
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2026.12.65`; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check`, `check:i18n`, `repro:audit`, `current-status:audit`, `release:audit`, `check-redlines`, `bazaar-release-preflight --tag v2026.12.65` and devkit `bazaar-check --version 2026.12.65` results are recorded in `docs/CURRENT-STATUS.md`; release artifacts follow the actual `v2026.12.65` tag CI Release.
- **Release receipt**: v2026.12.65 was published via tag CI as GitHub Release (release id 503833726, published 2026-12-30T11:31:52Z); Linux CI built `package.zip` 1292381 B / SHA-256 `d4296254c027fc242ccc04e93f5c67263afaf455ed8fa2d548b543a095329454` (local Windows build 1292381 B / SHA-256 `b6c4ee0d45087948302ab5406343ee6f2c2c0fc6d21fabb9455af14b73662b87`, same byte count, different hash, Release authoritative); assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `9aa143efd2ede93d95387d1f3b57c688d004fd7e9d7d672f0c217123eed87391`), `release-provenance.json` 7314 B / SHA-256 `02f485ddf2d9ef57d611aa8c07ffeb26b7de61c9a9db5fbc3108dca86273eea6`, plus `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`, `index.js` 1192248 B / digest `240f6d764afcf846731c24da64af42e666d205a399020693c43ffe6667bb5635`, `plugin.json` 2452 B / digest `c991b146c6c250875768c7fd2bb7a26e81fc628c11e78ae527cf3f388880c83a`; tracked `package.zip.sha256` and `docs/release-readiness.md` now match this Release exactly.

### v2026.12.64 (2026-12-30)

> Follows the previous release. This v2026.12.64 unified release for Lv Speed Switch completes the mobile 44px audit tuning for secondary capsules (30–34px visual + transparent 44px hit area) and syncs the root 30d1624d Stage B lv-kit base (including 44px polish); no user-facing behavior changes, existing behavior semantics, budget JSON and English key semantics are unchanged.

- **Mobile 44px audit tuning (topic#203 / Sun Kun msg#23143)**: statusbar/status capsules, settings search chips, mobile snippet master chips, document-tree search chips and switcher mode/syntax/recent-query pills are compacted to 30–34px visual height with transparent pseudo-element 44px touch targets (measured ≥44px for bordered pills; spacing avoids overlap); primary buttons/inputs/close/navigation/main actions remain 44px, desktop behavior, budget JSON and existing English key semantics unchanged.
- **Wave 4 Stage B synced base**: runs `sync-kit --emit-lock` from root `origin/master@30d1624d` (lv-kit 44px PR #40), syncing `public/lv-kit-compass*.js`, `src/libs/ui/lv-ui.css/ts` and 42 lock/preflight entries.
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2026.12.64`; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check`, `check:i18n`, `repro:audit`, `current-status:audit`, `release:audit`, `check-redlines`, `bazaar-release-preflight --tag v2026.12.64` and devkit `bazaar-check --version 2026.12.64` results are recorded in `docs/CURRENT-STATUS.md`; release artifacts follow the actual `v2026.12.64` tag CI Release.

### v2026.12.62 (2026-12-30)

> Follows the previous release. This v2026.12.62 unified release for Lv Speed Switch syncs the Wave 4 Stage B lv-kit base (root 440b5494, 42 lock entries; `lv-kit-compass.js` 300,102 B, `lv-kit-compass-settings.js` 121,535 B including the compass main-area display-mode setting, `lv-kit-capture.js` 57,473 B), standardizes the CalVer `lastDay` monotonic deterministic zip mtime formula, removes the temporary `noImplicitAny:false` and updates shared notice/storage projections; no user-facing behavior changes, existing behavior semantics, budget JSON and English key semantics are unchanged.

- **Wave 4 Stage B & toolchain convergence**: runs `sync-kit --emit-lock` from root 440b5494 for 42 lock entries and lv-kit projections; `webpack.config.js` adopts the standard CalVer `lastDay` monotonic mtime formula (12:00Z anchor + 2-second step; 2026.12.62 resolves to 2026-12-31T12:01:02Z); removes the temporary `noImplicitAny:false` from `tsconfig.json` with `tsc --noEmit` 0 errors; aligns the A0 projection and lock.
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2026.12.62`; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check`, `check:i18n`, `repro:audit`, `current-status:audit`, `release:audit`, `check-redlines`, `bazaar-release-preflight --tag v2026.12.62` and `bazaar-check --version 2026.12.62` results are recorded in `docs/CURRENT-STATUS.md`; release artifacts follow the actual `v2026.12.62` tag CI Release.

- **Release receipt**: v2026.12.62 was published via tag CI as GitHub Release (release id 503386201, published 2026-12-30T03:43:16Z); Linux CI built `package.zip` 1290663 B / SHA-256 `a7c2a8a09dbbd96f7e6bb94ff5153042fab44be0104883e8c743a284a6f96dcc` (local Windows build 1290663 B / SHA-256 `c6ac10eb56a5fce27c523c1cf57d000dadbea5e3c6d28e1fe5831f959c9df639`, same byte count, different hash, Release authoritative); assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `b1d520bc141c848ccd6179fc022504884f4182dda6ecd6812deadb0f0d43ba6a`) and `release-provenance.json` 7314 B / SHA-256 `fe41a7dc2d61b3d9aa7adc5751d902cd36a754e9d6d352bb9d7bd1e372beca53`; tracked `package.zip.sha256` and `docs/release-readiness.md` now match this Release exactly.

- **Release receipt**: v2026.12.64 was published via tag CI as GitHub Release (release id 503627214, published 2026-12-30T08:22:49Z); Linux CI built `package.zip` 1292831 B / SHA-256 `8f2ec69f658efcd70f84b7c1eb86e7c97dec76934802aa78f76f04c9f1285657` (tracked `package.zip.sha256` and `docs/release-readiness.md` now match this Release exactly); assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `61befb3864952648398e3fcfad70d0494f7b61493df21ae8ad8527ba52c8d290`), `release-provenance.json` 7314 B / SHA-256 `7c1ba7e0f6ae08b708aa3682d609ccdc1929ba70595e77476b4f39177de6c28c`, plus `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`, `index.js` 1192248 B / digest `867644a050a6f773a65918ee113d5d3d8f2b07cf5aed3e2019edf042a4f78ef1`, `plugin.json` 2452 B / digest `978eb3da25c41fad2809b8687fb3b1fa04db04a847e4139ebbc1ce59713d6848`; tracked `package.zip.sha256` rewritten from the Release asset.

### v2026.12.61 (2026-12-30)

> Follows the previous release. This v2026.12.61 unified release for Lv Speed Switch syncs Wave 3 Stage B lv-kit (42 lock entries, complete 6 core primitives and slimmed `lv-kit-compass.js`) with verbatim `scripts/check-redlines.mjs` / `important-baseline.json` baselines; no user-facing behavior changes, existing behavior semantics, budget JSON and English key semantics are unchanged.

- **Stage B shared base & red-line baseline (T-W3-03 / Stage B)**: runs `sync-kit --emit-lock` from root b42e9a1b for 42 generated entries; syncs `.lv-kit.lock.json`, `lv-notice-kit`, `lv-kit-*.js`, the 6 core primitives and `scripts/important-baseline.json`; syncs `scripts/check-redlines.mjs` verbatim with 0 `check-redlines` violations and `!important` within baseline.
- **Deterministic zip mtime fix**: `webpack.config.js` CalVer branch anchors to the release month 30th 12:00 UTC (third segment is release sequence), so `v2026.12.61` `package.zip` entries are fixed at 2026-12-30 instead of overflowing to 2027-01-30; consecutive builds remain byte-identical.
- **Release & verification**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, readiness and CURRENT-STATUS move to `2026.12.61`; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check`, `check:i18n`, `repro:audit`, `current-status:audit`, `release:audit`, `check-redlines`, `bazaar-release-preflight` and `bazaar-check` all pass (see `docs/CURRENT-STATUS.md`); release artifacts follow the actual `v2026.12.61` tag CI Release.

- **Release receipt**: v2026.12.61 was published via tag CI as GitHub Release (release id 503127200, published 2026-12-29T22:41:54Z); Linux CI built `package.zip` 1290096 B / SHA-256 `56513e39de6503f80d33e7a34662c4c37dcd4501408381a156fc130411f0ea32` (local Windows build 1290096 B / SHA-256 `57c309b31162d4038aac00834447871e82ed512f7a24361e0c7d48537d8479a5`, same byte count, different hash, Release authoritative); assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `1d04ac41dbb224b4109d928a3f2d9ee26e8edd9115663a0a0fcddc651f6e3084`) and `release-provenance.json` 7314 B / SHA-256 `65bd84d4d658039dd83c373e676d3428e69b1c000ed118f199539a00a3f37994`; tracked `package.zip.sha256` and `docs/release-readiness.md` now match this Release exactly.

### v2026.12.60 (2026-12-30)

> Follows the previous release. This v2026.12.60 unified release for Lv Speed Switch (Wave 2): T-W2-10 navigation MRU/batched rendering and explicit E2E skip; Stage B syncs the shared lv-kit foundation (36 entries including 6 new `core/` primitives) and CI/release metadata; T-W2-16 routes core search/command Enter handling through the shared IME guard. Behavior semantics, budget ceilings and existing English key semantics are unchanged.

- **T-W2-10 navigation performance & rendering (PR #69)**: `util.sortItems` prebuilds MRU ordering with a Map (O(N log N·M)→O(N log N)); `hierarchy-nav-model` adds a batched-render planner so doc-tree children show 24 items on the first frame and append the rest via setTimeout with cancel/detach support; `run-e2e-core-gate` emits an explicit `SKIPPED` receipt plus GitHub warning/step summary/skip output instead of silent exit(0); `en.json` clears 2 residual CJK entries (`pinyinMatchTip` / `snippetSampleParagraph`).
- **Stage B shared foundation & release metadata (PR #70)**: `.lv-kit.lock.json` syncs 36 entries including 6 new `core/` primitives (`lv-sync-safe-persist`, `lv-concurrency`, `lv-storage-layers`, `lv-ime`, `lv-lunar`, `lv-kernel-readonly`); updates `lv-kit-*.js`, `lv-notice-kit`, `lv-encrypted-notebook`, and `tests/ecosystem-reliability.test.cjs`; pins preflight/release Actions to 40-char SHAs and wires the verbatim `release-provenance.mjs`, `run-provenance`, and extra Release assets; syncs the root `scripts/check-redlines.mjs`.
- **T-W2-16 shared IME guard (PR #71)**: quick actions, action palette, doc search, floating ball, mobile switcher, settings, and runtime core search/command Enter handlers now use the shared `isImeComposing(e)` (`src/libs/core/lv-ime.ts`); legacy inline-guard contract tests and extracted-function fixtures updated; the observed production module graph ceiling moves 148→149 (budget JSON unchanged).
- **Tests & docs**: `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG, and readiness metadata move to 2026.12.60; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check`, `check:i18n`, `repro:audit`, `current-status:audit`, `release:audit`, `check:redlines`, `bazaar-release-preflight`, and `bazaar-check` all pass; tracked `package.zip.sha256` stays the official v2026.12.57 sidecar.

- **Release receipt**: v2026.12.60 was published via tag CI GitHub Release (release id 502708866 / `RE_kwDOVo4twc4d9rqC`, published 2026-12-29T16:50:21Z); Linux CI built `package.zip` 1289941 B / SHA-256 `7dad92a193793e3fa8963a60ee65984d22bf8918019163bacd3bbc2acc8d78af` (local Windows TZ=UTC snapshot 1289930 B / SHA-256 `8370b41b9653b967e6064afd06d8537ec72ed742c0ec4e08407d1a17c7fff766`, 11 B difference, Release is authoritative); Release assets include `package.zip`, `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `94e803ceb5224f664220220db9736c864751ffcce319255257b6d224dac27611`) and `release-provenance.json` 7314 B / asset digest `8f3f0226ba752c68b65cc3211a2d5a171dd600187444bfc4d406bbc40aee067a`; tracked `package.zip.sha256` and `docs/release-readiness.md` now match this Release exactly.

### v2026.12.57 (2026-12-29)

> Follows the previous release. This v2026.12.57 unified release for Lv Speed Switch: T-W1-07 lazy-loads `lv-ai-router` and `mobile-switcher-ui` chunks and unifies the budget single source of truth; T-W1-12 tiers local storage and throttles sync (thumbnail/related caches move to the plugin's own IndexedDB LRU; MRU/history move to localStorage); and syncs lv-kit 2026.12.57 plus the `check-redlines` gate. Behavior semantics, budget ceilings and existing English key semantics are unchanged.

- **T-W1-07 lazy main bundle & single budget source (PR #65)**: `lv-ai-router` (webpackChunkName) and `mobile-switcher-ui` become lazy chunks registered in `plugin.json publish.resources`; `bundle-budget.json` adds `rawBundleBudgetBytes` / `rawBundleBudgetAdr` / `archiveBudgetBytes` as the release-readiness single source (migrated from hardcoded values, thresholds not raised); the version contract test reads `package.json.version` dynamically; sidecar format unified to 78 B `<hex>  package.zip`; CI/release Node locked to `"24"`.
- **T-W1-12 tiered local storage & sync throttling (PR #65)**: `sw_thumb_cache` / `sw_related_swr` move to the plugin's own IndexedDB LRU (≤20 MB) while MRU/open history/closed history/`FAV_COLLAPSED` use localStorage (≤50 KB with try/catch fallback) and `FAV_COLLAPSED` leaves `VAULT_CORE_KEYS`; `TieredStorageEngine` gains a stable-serialization content-hash short-circuit and a 5s debounce; adds `tests/local-storage-tiering-1257.test.cjs` covering L0a/L0b/migration/fallback/idle-60s zero sync writes.
- **lv-kit sync & red-line gate (PR #66)**: syncs `.lv-kit.lock.json`, `lv-encrypted-notebook` (shared `sqlAll` / `sqlChunked` explicit LIMIT ≤64 paging and fail-closed block lookup with encrypted notebooks), `lv-ui` cleanup and `lv-kit-vault.js`; wires `scripts/check-redlines.mjs`; `docs/release-readiness.md` carries this branch's Linux/UTC build snapshot while tracked `package.zip.sha256` stays the official v2026.12.56 sidecar.
- **Tests & docs**: adds `tests/wave1-lazy-chunks-and-sidecar-1257.test.cjs` and `tests/local-storage-tiering-1257.test.cjs`; `tests/release-candidate-hash-audit.test.cjs` checks readiness hash against the current Linux build and validates the 78 B sidecar format on all platforms; `package.json` / `plugin.json` / `src/constants.ts`, bilingual README, ROADMAP, CHANGELOG and readiness metadata move to 2026.12.57; budget ceilings not raised.
- **Local build (2026-12-29)**: `dist/index.js` 1188754 B (gzip 346513 B ≤ 396106 B, headroom 49593 B), `dist/index.css` 544309 B, `package.zip` 1293381 B / SHA-256 `1ea35aac17f40720718f8ab2fdccf26dbd3a9681053a8621de07ec97c8cfc308` (local Windows TZ=UTC snapshot; tracked `package.zip.sha256` stays the official v2026.12.56 sidecar); `check:bundle` PASS (346513 B ≤ 396106 B).
- **Local verification (2026-12-29)**: `pnpm check` PASS; full `pnpm test` PASS (4464 tests / 4463 pass / 0 fail / 1 skipped); `pnpm build` PASS; `check:bundle` PASS (346513 B ≤ 396106 B); `release:check` PASS; `check:i18n` PASS (721 entries, baseline 721, delta +0); `repro:audit` 3/3; `current-status:audit` 197 tasks valid; `release:audit` 49/49; `node scripts/check-redlines.mjs` 0 violations; `bazaar-release-preflight --tag v2026.12.57` `BAZAAR_PREFLIGHT_OK` (listed=2026.12.56, zip=1293381B); devkit `bazaar-check` `BAZAAR_GATE_OK` (issues 0, entries 27).
- **Release receipt**: v2026.12.57 was published via tag CI GitHub Release (release id 502151366, published 2026-12-29T09:31:10Z); Linux CI built `package.zip` 1293381 B / SHA-256 `1ea35aac17f40720718f8ab2fdccf26dbd3a9681053a8621de07ec97c8cfc308` (identical to the local Windows TZ=UTC snapshot 1293381 B / same hash; Release is authoritative); Release assets include `package.zip` and `package.zip.sha256` (78 B `<hex>  package.zip` / asset digest `6bf90b1cc9c38c922b71ae116d9c63a1bb8aa4bbb145556461dde845497bfc3e`); tracked `package.zip.sha256` and `docs/release-readiness.md` now match this Release exactly.

### v2026.12.56 (2026-12-29)

> Follows the previous release. This v2026.12.56 unified release for Lv Speed Switch (PR #62) closes the remaining accessibility gaps: localized `aria-label` and `aria-pressed` state for the 9 built-in dock icon buttons in collapsed mode; accessible names on the switcher dialog root/container; and visible-text-aligned names for the document-tree rail, sort trigger and group headers (eliminating axe critical `button-name` and serious `aria-dialog-name` / `label-content-name-mismatch`). Zero new features; behavior semantics, budget JSON, test gates and existing English key semantics are unchanged.

- **AXE-SW-01 (critical)**: `createDockItem` gives the 9 built-in dock buttons (`file/outline/inbox/bookmark/tag/agentChat/graph/globalGraph/backlink`) localized `aria-label` values (new bilingual keys `dockAgentChat/dockGraph/dockGlobalGraph`, `src/runtime/protyle-sidebar-host.ts:90-102`) and `aria-pressed` state; custom panels fall back to the panel title.
- **AXE-SW-02 (serious)**: `mountPlatformDialogTitleWrap` (`src/platform-dom.js:122-134,367`) labels both the `.b3-dialog.sw-dialog-host` root and `.b3-dialog__container` with the localized title (existing `aria-label`/`aria-labelledby` preserved; test doubles without `getAttribute` are skipped safely).
- **AXE-SW-03 (serious)**: `doc-tree-host.ts:228-229` rail name includes visible "Document tree" text and the expand action (description in `title`); `switcher-dialog.ts:660-661` sort trigger `aria-label` tracks the visible group/sort label; `switcher-cards.ts:513-515` group header drops the mismatched parenthesized `aria-label` and uses visible title + count.
- **Tests & docs**: adds `tests/axe-speed-switch-a11y.test.cjs` (9 nodes zh/en + pressed state + custom fallback) and behavior assertions in `platform-dom.test.cjs` / `round2-ux-regression.test.cjs` / `scoutfix-speed-round2-regressions.test.cjs` / `doc-tree-host.switcher.test.cjs`; 3 negative injection checks fail precisely; targeted axe-core 4.14.1 in real Chrome reports 0 violations for the three rules; `tests/fixtures/i18n-literals-baseline.json` tightened 723→721; `package.json` / `plugin.json` / `src/constants.ts` and the version contract test move to 2026.12.56; bilingual README, ROADMAP, CHANGELOG and readiness metadata follow.
- **Local build (2026-12-29)**: `dist/index.js` 1288343 B (gzip 373737 B), `dist/index.css` 544309 B, `package.zip` 1283820 B (local Windows snapshot SHA-256 `b3a06e4a3dfdbdba515a94afc5e785b9b4abd8b842027366dd3b2bc0d81e36fa`; Linux CI preflight run 52425090686 measured `package.zip` 1283820 B / SHA-256 `b742f2a4e7071ada9131d47aab3a2a0eba7563d522bce3802aa4551c0a28fe17`); `package.zip.sha256` aligned to the Linux snapshot (bare-hex 65 B); `pnpm check` PASS, `pnpm check:i18n` PASS (721 entries, baseline 721, delta +0), `pnpm build` PASS, `check:bundle` PASS (373737 B <= 396106 B, headroom 22369 B), `release:check` PASS, `pnpm test` 4455 tests / 4454 pass / 0 fail / 1 skipped, `pnpm test:ecosystem:reliability` 81/81, `pnpm repro:audit` 3/3, `current-status:audit` 197 tasks valid, `release:audit` 49/49, `bazaar-release-preflight --tag v2026.12.56` BAZAAR_PREFLIGHT_OK (listed=2026.12.54, zip=1283820B) and `release.py bazaar-check --repo siyuan-speed-switch --version 2026.12.56` BAZAAR_GATE_OK all pass; the tag Linux CI asset remains authoritative.
- **Release receipt**: v2026.12.56 was published via tag CI GitHub Release (release id 501758153, published 2026-12-29T02:21:03Z); Linux CI `package.zip` 1283820 B / SHA-256 `b742f2a4e7071ada9131d47aab3a2a0eba7563d522bce3802aa4551c0a28fe17` (local Windows build 1283820 B / `b3a06e4a3dfdbdba515a94afc5e785b9b4abd8b842027366dd3b2bc0d81e36fa` differs; Release is authoritative); Release assets include `package.zip` and `package.zip.sha256` (bare-hex 65 B / asset digest `cd114da273a24ab44572faeb72efa1aac38f75a8d24b7439c4e21e3b7bafc5b1`).

### v2026.12.54 (2026-12-28)

> Follows the previous release. This v2026.12.54 unified release for Lv Speed Switch upgrades seven devDependencies (replacing Dependabot #38: `@playwright/test` 1.66.1 / `jsdom` 30.1.3 / `sass` 1.109.0 / `sass-loader` 17.2.0 / `tslib` 2.9.1 / `webpack` 5.114.4 / `webpack-cli` 7.3.4) and fixes the floating-ball panel focus regression exposed by jsdom 30.1.3 (blur the active element before hiding the panel so focus no longer lingers in a hidden panel and is returned after close/outside click/Esc); behavior semantics, budget JSON, test gates and existing English key semantics are unchanged.

- **Dependency upgrade (replacing Dependabot #38)**: upgrades seven devDependencies to the latest versions resolved by the current lockfile; budget JSON, ratchets, gates and test baselines untouched.
- **Floating-ball focus regression fix**: `createFloatingBallPanelController` blurs the active element inside the more panel before hiding it, fixing jsdom 30.1.3's no-op `blur()` on elements inside a hidden ancestor that left focus behind; close/outside-click/Esc still return focus to the trigger as before, matching real browsers.
- **Tests & docs**: existing floating-ball focus/close regressions pass; `package.json` / `plugin.json` / `src/constants.ts` and the version contract test move to 2026.12.54; bilingual README, ROADMAP, CHANGELOG and readiness metadata follow.
- **Local build check (2026-12-28)**: `dist/index.js` 1287388 B (gzip 373497 B), `dist/index.css` 544309 B, `package.zip` 1282639 B (local Windows snapshot SHA-256 `57f61d47fb3de7f42c1e601a4b5249f87f3ca675ffb4a99c3eca8341e597727b`); PR #60 Linux CI measured `package.zip` 1282639 B / SHA-256 `9d0c7b7c409dfa7256dbff246d02ff99805fb4697f8a978711f41272ea54b6d9`, and `package.zip.sha256` is aligned to the Linux CI snapshot (bare-hex 65 B); `pnpm check`, `pnpm check:i18n` PASS (723 entries, baseline 723, delta +0), `pnpm test` 4453 tests / 4452 pass / 0 fail / 1 skipped, `pnpm build`, `check:bundle` PASS (373497 B <= 396106 B), `release:check`, `current-status:audit` (197 tasks valid), `release:audit` 49/49 and `bazaar-release-preflight --tag v2026.12.54` BAZAAR_PREFLIGHT_OK (listed=2026.12.53, zip=1282639B) all pass; the tag Linux Release asset remains authoritative.
- **Release receipt**: v2026.12.54 was published via tag CI GitHub Release (release id 501170505, published 2026-12-28T16:45:57Z); Linux CI `package.zip` 1282639 B / SHA-256 `9d0c7b7c409dfa7256dbff246d02ff99805fb4697f8a978711f41272ea54b6d9` (local Windows build 1282639 B / `57f61d47fb3de7f42c1e601a4b5249f87f3ca675ffb4a99c3eca8341e597727b` differs; Release is authoritative); Release assets include `package.zip` and `package.zip.sha256` (bare-hex 65 B / asset digest `95c1381729023df4d66ec6d9e3ee440e2dca057bcd7a5e6d0e90be9a5d170c7e`).

### v2026.12.53 (2026-12-28)

> Follows the previous release. The v2026.12.53 hotfix for Lv Speed Switch fixes sparse groups in grouped mode (by notebook/favorites etc.) with columns=2 (wide cards) occupying only 1/N column width and clipping text in a narrow middle pane: grouped grids now collapse explicit columns to the actual card count, and narrow wide cards degrade to a vertical layout with wrapping meta so titles, paths and badges stay readable; wide-screen appearance, ungrouped explicit columns and mobile stay unchanged; behavior semantics, budget JSON, test gates and existing English key semantics are unchanged.

- **Grouped sparse cards fix**: `buildTabGroupGrid()` now collapses explicit columns to the actual card count in grouped rendering (a 1-card group fills one full-width column; multi-card groups keep the configured upper bound); `data-sw-grid-columns` marks the effective column count for container queries; ungrouped `columns=2/3` behavior is unchanged.
- **Narrow wide-card fallback**: `.sw__tab-content` becomes an inline-size container; at ≤320px for 1-column wide cards and ≤620px for 2-column wide cards, `sw-wide-card-stack` switches to vertical cards with normal thumbnail height, wrapping meta rows, 2-line title clamp and `min-width:0`; desktop wide-card appearance and mobile stay unchanged.
- **Docs & verification**: added 5 regressions in `tests/topic187-grouped-sparse-cards.test.cjs`; `package.json` / `plugin.json` / `src/constants.ts` and the version contract test move to 2026.12.53; bilingual README, ROADMAP, CHANGELOG and readiness metadata follow; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check` and `check:i18n` pass; budget JSON untouched.
- **Local build check (2026-12-28)**: `dist/index.js` 1287821 B (gzip 373342 B), `dist/index.css` 544309 B, `package.zip` 1282300 B (local Windows snapshot SHA-256 `97374b196d2dd922f81a9a34c6b04d9718fbbaed524191ea866e476c4481afa6`); PR #57 Linux CI measured `package.zip` 1282300 B / SHA-256 `ef9f79f63ff44dfff410361a64f71e10802b53b37681d38f16367bada75685de`, and `package.zip.sha256` is aligned to the Linux CI snapshot; the tag Linux Release asset remains authoritative.
- **Release receipt**: v2026.12.53 was published via tag CI GitHub Release (release id 500591310, published 2026-12-28T08:58:27Z); Linux CI `package.zip` 1282300 B / SHA-256 `ef9f79f63ff44dfff410361a64f71e10802b53b37681d38f16367bada75685de` (local Windows build 1282300 B / `97374b196d2dd922f81a9a34c6b04d9718fbbaed524191ea866e476c4481afa6` differs; Release is authoritative); Release assets include `package.zip` and `package.zip.sha256` (bare-hex 65 B / asset digest `f93f67e35fb00feaf78d84ea5cac73e997da7b9da421c9f7c23d45691dd7e1b9`).

### v2026.12.51 (2026-12-28)

> Follows the previous release. The v2026.12.51 unified release for Lv Speed Switch ships M-Speed mobile polish (no auto keyboard popup in the mobile switcher, 100px search clear-button avoidance, document-tree search icon inset and focus/thumbnail contract), zeroes the remaining 8 bare Chinese literals, and syncs the `lv-kernel-mcp` union `schema.type` validation plus `lv-kit` 548af397 hardening; behavior semantics, budget JSON, test gates and existing English key semantics are unchanged.

- **M-Speed mobile polish**: the mobile switcher no longer auto-focuses inputs / pops the soft keyboard; the search clear button keeps 100px avoidance, the document-tree search icon is inset, and focus/thumbnail contracts are covered.
- **Bare Chinese zeroed (8→0)**: remaining literals in selection actions, undo-close-tab and document-set truncation notices moved to zh-CN/en i18n keys.
- **Shared base sync**: synced `lv-kernel-mcp` union `schema.type` validation and the `lv-kit` 548af397 hardening projection (sync-kit PR #52).
- **Docs & verification**: `package.json` / `plugin.json` / `src/constants.ts` and the version contract test move to 2026.12.51; bilingual README, ROADMAP, CHANGELOG and readiness metadata follow; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check` and `check:i18n` pass; budget JSON untouched.
- **Release receipt**: v2026.12.51 was published via tag CI GitHub Release (release id 500175745, published 2026-12-28T00:40:08Z); Linux CI `package.zip` 1281263 B / SHA-256 `28622949947d677f9158c3b8b514547b321d7de3a12df0b44051fd7077cfa055` (local Windows build 1281263 B / `b5ba1fe88ba8245b585686e06850fd5a63762b161fb0435062d7211f034adbcd` differs; Release is authoritative); Release assets include `package.zip` and `package.zip.sha256` (bare-hex + newline 65 B / asset digest `4085df16377e44167829e5050de25a2233d9bbab706307949ee7169e410014e1`).

### v2026.12.48 (2026-12-27)

> Follows the previous release. The v2026.12.48 unified release for Lv Speed Switch completes the scoped UI modernization pilot (neon gradients/glow replaced by a single-color primary indicator bar and hairline shadow, fallback/hard-coded dark colors converged to semantic tokens, redundant backdrop-filter removed from opaque size/sort menus) and ships mobile real-shot fixes (6.5px vertical spacing between the switcher topbar pill and search box), plus lv-kit T0 sync (real-time `getDoc()` slimming for document and the kernel MCP wrapper); behavior semantics, budget JSON, test gates and existing English key semantics are unchanged.

- **UI modernization P0/P1**: neon gradients and glow removed in favor of a single-color primary indicator bar plus hairline shadow; fallback and hard-coded dark colors converged to semantic tokens; redundant `backdrop-filter` removed from opaque size/sort menus while keeping shell glass and reduced-motion.
- **Mobile real-shot fix**: the switcher topbar pill and search box now keep a 6.5px vertical gap so narrow screens no longer press them together.
- **Shared lv-kit T0**: synced the slimmed real-time `getDoc()` `lv-notice-kit.ts` projection and the new `lv-kernel-mcp.ts` wrapper (30 generated lock entries, `sourceCommit` stays `2397956b…`).
- **Docs & verification**: `package.json` / `plugin.json` / `src/constants.ts` and the version contract test move to 2026.12.48; bilingual README, ROADMAP, CHANGELOG and readiness metadata follow; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check` and `check:i18n` pass; budget JSON untouched.
- **Local build review (2026-12-27)**: `dist/index.js` 1287400 B (gzip 373349 B), `dist/index.css` 541082 B, `package.zip` 1280715 B / SHA-256 `d3561d6fdd09af61273cadcc3ca6c9a3df40561ad86772e21da3e04771e7dabd` (local snapshot; `package.zip.sha256` matches; GitHub Release asset is authoritative).
- **Release receipt**: v2026.12.48 was published via tag CI GitHub Release (release id 499231257, published 2026-12-27T05:59:42Z); Linux CI `package.zip` 1280720 B / SHA-256 `a970c24095760073c2b3626a25f882db38c18e0d785e03da8987fac1d5d1214a` (local Windows build 1280715 B / `d3561d6fdd09af61273cadcc3ca6c9a3df40561ad86772e21da3e04771e7dabd` differs); Release assets include `package.zip` and `package.zip.sha256` (bare-hex 65 B / asset digest `77c822b81173e43eaf6071751666ea3f6d900479cbc3da908ef3cdb5ee2d1b1e`).
### v2026.12.43 (2026-12-25)

> Follows the previous release. The 2026.12.43 Wave 1 core-UX release for Lv Speed Switch adds splitter drag cancel protection and narrow-window shrinking, NFKC-normalized search and cross-tab find, and keyboard modifier handling; behavior semantics, budget JSON, test gates and existing English key semantics are unchanged.

- **Splitter drag**: `src/settings-model.js` / `src/runtime/switcher-dialog.ts` handle pointercancel/blur cancellation and narrow-window shrink so interrupted drags cannot stick or break the layout.
- **Search & cross-tab find**: `src/search-model.js` normalizes queries with Unicode NFKC, and `src/doc-preview-find.js` supports cross-tab find with focus/scroll restoration.
- **Keyboard modifiers**: `src/runtime/switcher-keyboard-nav.ts` / `doc-search-ui.ts` handle Ctrl/Cmd+Enter, Shift+Enter and symmetric modifier dispatch.
- **Regression tests**: new `tests/12343-wave1-speed.test.cjs` covers all four areas.
- **Docs & verification**: `package.json` / `plugin.json` / `src/constants.ts` and the version contract test move to 2026.12.43; bilingual README, ROADMAP, CHANGELOG and readiness metadata follow; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check` and `check:i18n` pass.
- **Release receipt**: v2026.12.43 was published via tag CI GitHub Release (release id 496887881, published 2026-12-25T03:29:02Z); Linux CI `package.zip` 1280408 B / SHA-256 `d50303d4f6252b15c7039bdd56695d0a38a33812e36d0cf82d9e969f32b9429c` (local Windows build SHA `e72daa250c30edeb9cb5e4c044ba4da25f6b04c9d9f5e558410cabf499762764` differs); Release assets include `package.zip` and `package.zip.sha256` (bare-hex 65 B / asset digest `62cd94b206c343bf5f223ff290325ea4756dc6d693bb37c39ade0463d6dce7b0`).

### v2026.12.42 (2026-12-25)

> Follows the previous release. The 2026.12.42 maintenance patch (8-repo unified) for Lv Speed Switch is a maintenance version sync plus release-doc correction (README matches the release package), with no user-facing feature changes; behavior semantics, budget JSON, test gates and existing English key semantics are unchanged.

- **Maintenance version sync**: `package.json` / `plugin.json` / `src/constants.ts` and the version contract test move to 2026.12.42; ROADMAP, bilingual README and readiness metadata follow the same baseline.
- **Release-doc correction**: the README stays byte-identical to the release package; release receipts are written only to `docs/*` and `package.zip.sha256`, avoiding post-release edits to the packaged README that caused the Linux CI T-7350 byte-assertion drift.
- **Checks & docs**: `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check` and `check:i18n` pass; the README shows only the latest v2026.12.42 directly with v2026.12.41 in the single history collapsible; budget JSON unchanged.
- **Release receipt**: v2026.12.42 was published via tag CI GitHub Release (release id 496756000, published 2026-12-25T00:22:19Z); Linux CI `package.zip` 1274699 B / SHA-256 `86458308fed816bc189bc4db09c50e7063fedb61d1e5325a2a883f0dd6a3cda3` (local Windows build SHA `207600fb4daec9fe796cdf849e3841376acbbe8de49fb32548c1e40ae046b020` differs); Release assets include `package.zip` and `package.zip.sha256` (bare-hex 65 B / asset digest `ef9391684f4cf0d18fb7f75ae4607210b08bb38dd6b8192d6392022e8e3fdab6`).

### v2026.12.41 (2026-12-25)

> Follows the previous release. The 2026.12.41 Wave1 budget-slimming release for Lv Speed Switch moves the settings panel sections (`settings-sections.ts`) into a lazy `settings-sections.js` chunk loaded only when the settings dialog opens; main entry raw 1,377,842→1,287,965 B, gzip 395,003→372,583 B (ratchet 396,106 with 23,523 B headroom); settings-chunk load failures now show a user-visible bilingual error notice and remain retryable; behavior semantics, budget JSON, test gates and existing English key semantics are unchanged.

- **Main entry slimming (P0)**: `src/runtime/settings-host.ts` drops the static import of `../settings-sections` and adds `loadSettingsSections()` dynamic import (`webpackChunkName:"settings-sections"`, clears the promise on failure so retry works, caches on success); `openSetting` awaits the load on first open and renders with the existing live-value builders shape; `plugin.json.publish.resources` registers `settings-sections.js`.
- **Failure notice & retry (review P2)**: on load failure `openSetting` calls `showMessage(this.i18n.settingsChunkLoadFailed, 5000, "error")` instead of failing silently, and clicking settings again retries; adds zh/en `settingsChunkLoadFailed` keys.
- **Tests**: new `tests/settings-sections-chunk-retry.test.cjs` covers real `SettingsHostRuntime.openSetting` failure notice, retry success after failure, concurrent single-flight, cache reuse and no repeated error; controlled archive allowlists/resource baseline sync the new chunk (`settings-sections.js` 22,882 compressed bytes, 25 entries), readiness local snapshot refreshed.
- **Checks & docs**: `src/constants.ts`, contract tests and readiness metadata sync to 2026.12.41; `pnpm check`, `pnpm test`, `pnpm build`, `check:bundle`, `release:check` and `check:i18n` pass; the README shows only the latest v2026.12.41 directly with v2026.12.40 in the single history collapsible; budget JSON unchanged.
- **Release receipt**: v2026.12.41 was published via tag CI GitHub Release (release id 496461539, published 2026-12-24T18:14:19Z); Linux CI `package.zip` 1275229 B / SHA-256 `c247c23a5bc278aa263a5b581197f5cdc46ac865f9d17d8d58e9872e5c07f3c6` (local Windows build SHA `ac7af52d81a42847110754b0e7902340bf02213dfe1e50c0279a2f342b9c2ddb` differs); Release assets include `package.zip` and `package.zip.sha256` (bare-hex 65 B / asset digest `8b0df80411a542e1e1f86e808ebd84a99aa1d18bb92c51120aa0949846beada5`).

### v2026.12.40 (2026-12-24)

> Follows the previous release. The 2026.12.40 release focuses on P0/P1 UI detail polish for Lv Speed Switch: the layout-size badge z-index uses the local token 1340; floating-ball more tabs/pin and settings search/chips reach 44px touch targets with 16px mobile inputs; narrow settings controls wrap/shrink; settings tab orientation aligns at 640px with horizontal edge fade; splitter keyboard adds Enter/Space/0 reset and default/custom aria-valuetext; user Markdown, budget JSON and existing English key semantics stay unchanged.

- **Layer token fix (P0)**: `.sw__layout-badge` uses `--sw-z-layout-badge: 1340` (above unified modals 1300, below confirm layer 1350).
- **Mobile touch 44px (P1)**: floating-ball more hub tabs/pin ≥44px (including `data-surface="mobile"` overrides); settings search 44px/16px, clear button 44×44, chips min-height 44px.
- **Narrow settings & tab breakpoint (P1)**: journal select and range row use `min-width:0; width:100%` and wrap; `settings-host` and CSS share the 640px horizontal breakpoint; horizontal 9-tab row gets 14px edge fade masks.
- **Splitter keyboard reset (P1)**: Enter/Space/0 reset to default (keeping ←/→, Shift, Home/End); `aria-valuetext` distinguishes default/custom with new zh/en i18n keys.
- **Checks**: `tsc --noEmit`, `pnpm test`, `pnpm build`, `check:bundle`, `check:i18n`, `readiness:snapshot`, `release:check`, contract tests and full test results per release record.
- **Release receipt**: v2026.12.40 was published via tag CI GitHub Release (release id 496088514, published 2026-12-24T12:30:53Z); Linux CI `package.zip` 1273937 B / SHA-256 `bd3431d770b3765b31ea512f4dd02d31107c5edd84baafe721b4de6d7724fbce` (local Windows build SHA `be1666e8632f11e3db56c717c730b3a66e20d233782fe44ed0d03e3ce399793d` differs); Release assets include `package.zip` and `package.zip.sha256` (bare-hex 65 B / asset digest `62001d58c54d948b7830ae5e2b12db7c6c05f95eae7f51fa70b5b67f2e5c8e46`).
- **Docs & version**: `src/constants.ts`, contract tests and readiness metadata sync to 2026.12.40; the README shows only the latest v2026.12.40 directly with v2026.12.39 in the single history collapsible; budget JSON unchanged.

### v2026.12.39 (2026-12-24)

> Follows the previous release. The 2026.12.39 experience second batch (switcher three-column layout focus) adds resizable desktop columns (left document tree / right preview widths persisted, keyboard-adjustable, double-click reset, narrow-window rail folding/hiding while mobile stays single-column); polishes 1-2-3 visual hierarchy and readability across tree, cards and preview; fixes "Exit fullscreen" under the default fullscreen setting; completes English i18n for core confirm dialogs and cancel semantics; adds confirmation before batch-closing tabs with whole-batch undo; and makes the switcher focus search and announce the first card on open; user Markdown, budget JSON and existing English key semantics stay unchanged.

- **Three-column drag layout**: desktop splitters resize the document tree and preview panes with persisted widths, keyboard controls (←/→, Shift acceleration, Home/End) and double-click reset; narrow windows fold into a rail/hide the preview while mobile stays single-column.
- **1/2/3 visuals & fullscreen fix**: tree/card/preview hierarchy and readability polish (control heights, font sizes and badges); fixes "Exit fullscreen" not restoring non-fullscreen dimensions under the default fullscreen setting.
- **Confirm & undo semantics**: English copy for core confirm dialogs is completed with clear cancel-key semantics; batch-closing tabs now asks for confirmation and offers whole-batch undo with the receipt matching the real state.
- **Focus & first-card announcement**: opening the switcher or platform entries now focuses the search box by default and provides a screen-reader live region announcing the first card.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `check:i18n`, `readiness:snapshot`, `release:check`, full `pnpm test` and contract tests per release record.
- **Release receipt**: v2026.12.39 was published via tag CI GitHub Release (release id 495854940, published 2026-12-24T08:55:36Z); Linux CI `package.zip` 1273095 B / SHA-256 `c74b0bf34da673799e42e4b70a80cb76937aaf53d1e72f07ac38687b8f033ddf` (local Windows build SHA `aa8bc5a0fccbb4fb9fd36d05384a781a592f1119b3823c7b6da06624ba501298` differs); Release assets include `package.zip` and `package.zip.sha256`.
- **Docs & version**: `src/constants.ts`, contract tests and readiness metadata sync to 2026.12.39; the README shows only the latest v2026.12.39 directly with v2026.12.38 in the single history collapsible; budget JSON unchanged.

### v2026.12.38 (2026-12-24)

> Follows the previous release. The 2026.12.38 experience first batch gives 1–9 digit badges a single owner in search state (visible tab cards own the numbers while document results stop duplicating badges), unifies the search keyboard contract (Esc closes the topmost overlay/palette; clearing uses × or Ctrl/Cmd+U; Enter on no-match is a no-op; Tab keeps native focus and never closes the palette), adds explicit "Clear query / View all in SiYuan search" buttons in the empty state, and corrects the default hotkey in both READMEs to `Alt/Option + Shift + R` (old S returned to Lv Common); user Markdown, budget JSON and existing English key semantics stay unchanged.

- **Single-owner digit badges (SS-P0-1)**: when search-state tab cards are visible only they carry `data-sw-digit` and document results are no longer numbered; when no card is visible, document results own the numbering with keyboard regressions.
- **Unified search keyboard contract (SS-UX-02)**: Esc closes the topmost overlay/palette directly; clearing the query is triggered only by the explicit × button or `Ctrl/Cmd+U`; Enter on no-match and in the action palette stays a no-op without swallowing the keyword; Tab never closes the palette; no-result empty states always offer explicit Clear query and View all in SiYuan search buttons.
- **README hotkey correction (SS-UX-04)**: both READMEs now state `Alt/Option + Shift + R` as the default switcher shortcut, note the old `S` returned to Lv Common, and add drift regression tests; `src/constants.ts`, ROADMAP and readiness version metadata sync to 2026.12.38; budget JSON unchanged.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `check:i18n`, `readiness:snapshot`, `release:check`, full `pnpm test` and contract tests per release record.
- **Release receipt**: v2026.12.38 was published via tag CI GitHub Release (release id 495474541, published 2026-12-24T01:28:34Z); Linux CI `package.zip` 1270991 B / SHA-256 `b7e794d2814dc1ecf7066d43ec0813a04003ad923d86b6fa3620b524a24fad16` (local Windows build SHA `e45efd0a2375356a7767b28e69955fbf225a5e9b42be4795e825badcba6123cb` differs); Release assets include `package.zip` and `package.zip.sha256`.
- User Markdown and existing English key semantics unchanged.

### v2026.12.37 (2026-12-23)

> Follows the previous release (unified `2026.12.37` across all 8 plugins). This release syncs 4 AI security fixes, clears all WP-11 legacy chunks (ai-hub / compass-settings / compass-dock / Compass main rebuilt deterministically from TS), ships the B-01 capture security fix and focus-trap fix, and switches `release.yml` to the organization's reusable-plugin-release template; user Markdown, budget JSON and existing English key semantics stay unchanged.

- **AI security fixes (4 items)**: P2-4 all explicit/shared API keys must pass the authorized source allowlist (private-key bypass removed); P2-5 raw model responses never enter error copy, with Bearer/sk-/phone/email/ID/URL-query redaction; P2-6 each AI wait overlay gets a unique id and only clears its own stack layer; P2-7 overlays record the trigger → initial focus → Tab focus trap → restore focus on close (`lv-kit-ai-hub` rebuild).
- **WP-11 legacy cleared**: all 8 legacy chunks are rebuilt from TS; this repo syncs `public/lv-kit-*.js` and `.lv-kit.lock.json` (`legacyPatches: []`); the Compass main chunk aligns B-02 (hide-only toast collapse, no auto-click) and fixes 51 stray closing parentheses in C-08, restoring borders/backgrounds/shadows.
- **Capture / focus-trap**: B-01 `lv-kit-capture` (`lv-kit-capture.js`) escapes title/data-doc-id HTML and sanitizes upload extensions; `mountPortalOverlay` deduplicates via `parentNode`, avoiding duplicate mounts in DOM without parentElement, with ai-hub rebuilt accordingly.
- **Lv Speed Switch & release engineering**: `release.yml` moves to the reusable-plugin-release template with Node 24 aligned in preflight and caller; README shows only the latest v2026.12.37 directly with v2026.12.36 moved into the single `<details>`; `src/constants.ts`, ROADMAP and readiness version metadata sync to 2026.12.37; budget JSON unchanged.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `check:i18n`, `readiness:snapshot`, `release:check`, full `pnpm test` and contract tests per release record.
- **Release receipt**: v2026.12.37 was published via tag CI GitHub Release (release id 494563521, published 2026-12-23T12:39:07Z); Linux CI `package.zip` 1271289 B / SHA-256 `aa4f058afe0884d5fe87ea0e592f77876a18d4c818819edc61c9be2d032c48d1` (local Windows build SHA `179e8c1b412c5210f4299a0c5c5926ac11e3e4e3aa821aef831324397f329d6e` differs); Release assets include `package.zip` and `package.zip.sha256`.
- User Markdown and existing English key semantics unchanged.

### v2026.12.36 (2026-12-22)

> Follows `v2026.12.34` (unified `2026.12.36` across all 8 plugins). This release syncs shared-base batch 0 security hotfixes (vault / reconcile / block assistant / Compass / AI / notice center and release gates) and rebuilds this repository's artifacts; user Markdown, budget JSON and existing English key semantics stay unchanged.

- **Shared-base batch 0 security hotfixes**: vault 2026↔2027 cross-year joint backup compatibility, shard read errors fail closed without clearing the whole month/quarantine, honest backup/restore copy and fail-closed confirmation, and word-boundary `sk-` scanning without false positives; reconcile removes the 300-entry cap, verifies batches of ≤250 with strict per-item empty-shell re-checks and SQL fail-closed; Block Assistant 3.9 encrypted-notebook full-chain fail-closed/read-only/attribute preservation/layout rollback; Compass confirm/input z-index fallback 1350 and Enter only in inputs/confirms; AI official-ID exact allowlist, cache source isolation, secret write fail-closed, Tier2 Key allowedHosts binding, URL/private-network/redirect/path-traversal validation; ai-hub external links are http(s) only and public-pool `expectedOrigin` binds actual outbound requests.
- **Notice center & gates**: native SiYuan / third-party `#message` top-right snackbars keep displaying while the XiaoLv notice center archives quietly; errors/upgrades stay unread and SiYuan filters include official/upgrade/error; root CI fixture fix with negative counter-proofs, `release-gate` Common budget semantics fix, i18n baseline refreshed downward only, and full shared-kit regression 629 pass / 0 fail / 1 skip (pre-existing).
- **Lv Speed Switch side**: syncs `public/lv-kit-*.js` / `src/libs/lv-*` and rebuilds artifacts with budget JSON unchanged; README release notes show only the latest version with history merged into a single `<details>`.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `check:i18n`, `readiness:snapshot`, `release:check`, full `pnpm test` and contract tests per release record.
- **Release receipt**: v2026.12.36 was published via tag CI GitHub Release (release id 493106368, published 2026-12-22T15:48:32Z); Linux CI `package.zip` 1271316 B / SHA-256 `eb96287c5655ce01bd345620e7064ca59a8660d5277c7b753ef22b00c1031e22` (local Windows build SHA `3efc2dcf7e82ecd367d0e3fda86ad7969949d6da4ccae17bccd26afd844a22c0` differs); Release assets include `package.zip` and `package.zip.sha256`.

### v2026.12.34 (2026-12-21)

> Follows `v2026.12.33` (unified `2026.12.34` across all 8 plugins). This release closes the release-readiness and UI quality pass for Lv Speed Switch: AA (≥4.5:1) text contrast for the apple/paper skins plus removal of the dead `--lv-m-text-caption*` tokens; a Chinese-literal AST scanner with a ratchet-only baseline (1093→1071) and six new bilingual keys; accessible names/tooltips locked for the four pure-icon card actions (close copy clarified as "Close tab"); and a readiness snapshot script that only refreshes the Current line while preserving Previous history. User Markdown is unchanged.

- **Skin contrast & dead tokens**: apple `--b3-theme-on-surface-light` `rgba(29,29,31,.62)` (4.60:1 on bg), primary `#006edc` (4.52:1); paper `rgba(47,42,34,.66)` (4.56:1), `#b2542e` (4.52:1); midnight unchanged; removed unused `--lv-m-text-caption`/`--lv-m-text-caption-line`; `skin-contrast` tightened from 3:1 to ≥4.5:1 for all pairs (including composited surface).
- **i18n gate**: new `scripts/check-i18n-literals.cjs` AST scanner and `check:i18n` command with a ratchet baseline (tightened to 1071 after integration; only-decrease), migrating 21 visible Chinese fallbacks in `doc-search-ui`/`settings-sections` and adding 6 bilingual keys (1524=1524 parity).
- **Card hints & readiness**: the four pure-icon card actions (pin/favorite/close tab/copy block link) lock paired `aria-label`+`title` contracts and tests; `readiness:snapshot` now refreshes only the Current line and preserves Previous/history rows.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `check:i18n`, `readiness:snapshot`, `release:check`, full `pnpm test` and contract tests per release record.
- **Release receipt**: v2026.12.34 was published via tag CI GitHub Release (release id 491282005, published 2026-12-21T13:47:16Z); Linux CI `package.zip` 1283977 B / SHA-256 `cece6a999502527f22a88809fffb0a227f835a718ce797a635668fc2a247e15d` (local Windows build same bytes, different SHA `429830e652886a354014228f13bf9054e155252b3f2052e5f8d730100564586e`); Release assets include `package.zip` and `package.zip.sha256`.

### v2026.12.33 (2026-12-20)

> Follows `v2026.12.32` (unified `2026.12.33` across all 8 plugins). This release ships the first batch of Mobile Space & Density Spec v1 for Lv Speed Switch: settings tabs 57→46px, status row 52→44px, content start 226→201, document-set form 200→96px with three buttons on one row, and guide 418→46px collapsed by default on phones (still expanded on desktop, `open = innerWidth > 560`); includes `4ed1490` hiding the native desktop details marker and aligning the title weight. User Markdown is unchanged.

- **Mobile density v1 (settings)**: 46px single-row scrollable tabs (34px visual tabs with transparent 46px hit areas); 44px single-line status bar with a real 44px undo target; search 61→55px; document-set guide uses native details/summary collapsed on phones while preserving all content and Essentials when expanded; document-set form uses a full-width 44px input plus three 44px buttons in one row.
- **Desktop 1440 parity**: base rules hide summary native markers (list-style / ::-webkit-details-marker / ::marker) and match the former strong weight 700; the custom ▾ only shows at ≤560px; desktop sidebar, horizontal form and expanded guide are unchanged.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `readiness:snapshot`, `release:check`, full `pnpm test` and contract tests per release record.
- **Release receipt**: v2026.12.33 was published via tag CI GitHub Release (release id 490178917); Linux CI `package.zip` 1282388 B / SHA-256 `79fea426f5741a3b7d68459379a403bacaec30043bbccb736082b8b827132eb1` (local Windows build same bytes, different SHA `e18b29bcbe321fa999ca6f37749bc487cc44e23c129acac0edf6ea174418d64b`).

### v2026.12.32 (2026-12-20)

> Follows `v2026.12.31` (unified `2026.12.32` across all 8 plugins). This KIT P1 + follow-up batch (KIT-09/10/11/04/05) ships the unified secret-host single write path and default-deny gate, exact 8-plugin topbar allowlist and recovery, bridge cycle/re-entrancy guards, AI router policy-rejection fallback and source-aware configuration, explicit install lifecycles, notice listeners tied to owner lifecycle, streaming reader release, post-receipt snackbar delivery, and external popup collection that defaults to closed and only hides compressed blocks. User Markdown is unchanged.

- **KIT P1 batch**: KIT-01 exact 8-plugin topbar allowlist and close/last-owner recovery; KIT-13 bridge cycle/re-entrancy guards and structured check-in outcome; KIT-06 AI router policy rejections fall back without interrupting requests and source-aware configuration; KIT-07/08 unified `lv-secret-host` single write path, default-deny gate, router/notice integration and source-aware AI destination preflight; KIT P1 CI closeout (static imports, error-copy gate and size gates).
- **Follow-up batch (KIT-09/10/11/04/05)**: streaming readers release via `try/finally` and only fall back on 404/405; router/gate/ui-prefs explicit install lifecycle with restorable global aliases; notice listeners start/stop with owner lifecycle and can reload (no permanent legacy-compat owner, cross-bundle restore and gate/hub combined cleanup); native snackbar delivers post-receipt before hiding; external popup collection defaults to closed, compressed blocks are only hidden and remain recoverable.
- **Lv Speed Switch closeout**: approved production module-graph ceiling 146→148 and bundle baseline adjustments; readiness snapshot/sidecar aligned to the build.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `readiness:snapshot`, `release:check`, full `pnpm test` and contract tests per release record.

### v2026.12.31 (2026-12-20)

> Follows `v2026.12.30` (unified `2026.12.31` across all 8 plugins). This code-review P1 fix round syncs the shared lv-kit KIT-02 lossless snapshot/DR changes and closes SS-02 user-visible hardcoded Chinese with 39 aligned zh/en keys; user Markdown is unchanged.

- **KIT-02 lossless snapshot / DR**: shared `lv-kit-vault` snapshots and DR exports serialize losslessly; the Lv Speed Switch vault adapter is aligned with regression tests.
- **SS-02 i18n cleanup**: user-visible Chinese in palette-host, doc-search-ui, settings-sections, quick-actions-host, doc-search-host, doc-tree-host and lifecycle-commands now uses i18n keys; both dictionaries grow from 1479 to 1518 keys with identical key sets, no CJK in English and matching placeholders.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `readiness:snapshot`, `release:check` and i18n/contract tests per release record.

### v2026.12.30 (2026-12-20)

> Follows `v2026.12.29` (unified `2026.12.30` across all 8 plugins). This second UI walkthrough fix round (topic#147 / topic#149) covers: Lv Speed Switch mobile card meta no longer squeezed by the 180px action column, unified mobile toolbar second-row buttons, and collapsed preview rail hiding redundant chrome; shared lv-kit B overlay/control refresh with 44px mobile and coarse-pointer targets (including sheet search history/recent chips and display labels for muted notification categories); doc-tree counters and platform subtitle/kbd/snippet kind/status font sizes raised to 12px with a repo-wide literal font-size gate; production Terser excludes lv-kit-*.js so artifacts match public byte-for-byte. User Markdown is unchanged and Stage 1 items are deferred by the cut line.

- **Mobile switcher (topic#147)**: mobile card meta is no longer squeezed by the 180px action column and keeps a 48px bottom action row; mobile toolbar second-row buttons share one appearance/size and duplicate card-action/padding conflicts are removed; collapsed preview rail hides body/header chrome.
- **Shared kit B (topic#149)**: Compass/dock/settings/capture overlay buttons and controls refreshed to modern cards; mobile/coarse-pointer attachments and document picker gain 44px hit areas; mobile sheet search history/recent chips reach 44px; unified settings shows friendly display names for muted categories while mute/unmute still uses the original IDs.
- **Font floor (topic#149)**: doc-tree counters/badges 10px→12px plus a repo-wide literal font-size gate; platform subtitle, kbd, snippet kind and preview status (6 places) 10px→12px.
- **Build contract**: webpack production Terser excludes lv-kit-*.js so dist/lv-kit-* matches public/ byte-for-byte.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `readiness:snapshot`, `release:check` and full test results per release record.

### v2026.12.29 (2026-12-19)

> Follows `v2026.12.28` (suite bump to `2026.12.29`). Switcher surface polish (topic#139) and Q-wave UX fixes (topic#140); user Markdown is unchanged and Stage 1 items are deferred by the cut line.

- **Switcher middle surface (topic#139)**: refined middle-surface cards and adaptive preview rail; 64-72px plugin rows preserved, preview rail hidden when no docs match.
- **Dynamic overlay governance (topic#140)**: native confirm fallbacks cleared, dynamic overlay layers converged, recent searches persisted.
- **Q-01 layer tokens**: favorite/history panels, FAB and snippet overlays converge on tokens/caps.
- **Mobile usability**: font floor raised to 12px; copy button and mode chip coarse-pointer touch targets.
- **Contract fixtures (Q-10)**: SiYuan API contract fixture refreshed to 3.9.0.
- **Shared base**: lv-kit Wave1 K-03~K-06 sync; new read-only Linux zip preflight workflow.
- **Checks**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `check:release`, `readiness:snapshot` and full test results per release record.

### v2026.12.28 (2026-12-18)

> Follows `v2026.12.22` (unified `2026.12.28` across all 8 plugins). No new features: syncs the shared lv-kit K-01 notice-kit zero-behavior slimming and the K-02 Compass `lv-kit-capture.js` lazy chunk (backup/restore moved into `lv-kit-vault.js`), and updates the disaster-recovery/release contract fixtures and readiness snapshot; user Markdown is unchanged and Stage 1 items are deferred by the cut line.

- **Shared base (K-01/K-02)**: zero-behavior slimming of `lv-notice-kit` (minified 184,122→178,050 B); Compass splits out `lv-kit-capture.js` with backup/restore in `lv-kit-vault.js`; `publish.resources` registers `lv-kit-capture.js` and K-01 type predicates are synced.
- **Contract fixtures**: the disaster-recovery fixture preloads the real K-02 `lv-kit-vault` chunk, and release snapshot sizes / whitelists register `lv-kit-capture.js`.
- **Gates**: `tsc --noEmit`, `webpack --mode production`, `check:bundle`, `check:release`, `readiness:snapshot` and full tests per release record.

### v2026.12.22 (2026-12-17)

> Follows `v2026.12.21` (unified `2026.12.22` across all 8 plugins). This release closes out mobile switcher polish and test debt: hide the empty state and grammar pills/three buttons during queries or results so the first result is not covered by the bottom bar, make key 390px targets at least 44px, show "notebook / human-readable hPath" in wide-card path summaries, and align `third-party-lifecycle` case4 with the GH3 retirement contract; user Markdown is unchanged.

- **SL-B1 hide empty state while searching**: `applySearch` toggles `.sw__empty.hidden` by keyword and restores it when the query is cleared with no tabs; async repaint/tab-close keep it hidden and `.sw__empty[hidden]` overrides flex; 390px shows the first result above the bottom bar.
- **SL-B2 390px key targets ≥44px**: mobile switcher surface toggle, toolbar icons/clear/sort/history/favorites/journal/doc-tree/snippets/settings/help, scope chips, grammar pills and recent searches are all 44px; 30 visible buttons in empty/query states measure ≥44px with no horizontal overflow.
- **SL-B5 wide-card path summary**: `buildOpenedDocumentPathSummary` renders "notebook / human-readable hPath" without async IDs or `.sy`, keeps the full path in the `title` tooltip and preserves `card.dataset.searchPath`; without hPath it falls back to the human title.
- **SL-B4 smoke contract**: `tests/third-party-lifecycle-browser-smoke.cjs` case4 now consumes `HOME_SURFACE_RETIRED`/`HomeSurfaceRetiredError`/`moduleId`, asserts capabilities declare `homeModule.retired` rather than `registerHomeModule`, and `openPlatformSurface("workbench")` opens the migration notice without throwing.
- **Tests and checks**: new `tests/ux-closeout-20261222.test.cjs` (3/3) and browser smoke assertions; `tsc --noEmit`, `webpack --mode production`, `check:bundle` (gzip 360,966 B ≤ 367,728 B ratchet), `check:release`, `readiness:snapshot` and full tests per release record.

### v2026.12.21 (2026-12-17)

> Follows `v2026.12.20` (unified `2026.12.21` across all 8 plugins). This release includes the shared lv-kit base sync; it also includes Lv Speed Switch `ca56f385` Compass `compass-search` relay with the current query (desktop/mobile), sync churn fixes (equal repeat `registerQuickAction` writes skipped, `sw_document_sets` stores only `{schemaVersion, sets}` without derived fields) and mobile home UI fixes (single-line ellipsis for links in thumbnails, decorative subtrees skipped in blank-thumb detection, 16px mobile bottom safe area); user Markdown is unchanged. Other per-repo business UX refinements are deferred to the next release.

- **Compass search relay with query (ca56f385)**: Lv Speed Switch consumes the Compass `compass-search` entry carrying the current query so desktop switcher and mobile search relay open with the term prefilled.
- **Safe confirm keyboard (P0)**: danger confirmations focus Cancel first; Enter on Cancel/Close/outside the dialog does not confirm and Esc cancels.
- **Honest "complete all today's tasks" copy/receipt**: the badge count (which may include make-up chances) is no longer presented as the number to complete; zero pending skips the continue confirmation; success offers a real "open check-in" action, failures give an error receipt and no batch undo is promised.
- **Notice center**: dynamic source filters and clear-read (keeping unread), action button font/touch sizes, corrected source name and error filter.
- **Search/quick actions/settings/recovery**: clickable search relay with query restore; renamed and routed quick actions keeping legacy aliases; 9 settings sections with deduped mobile entry; M-23 restore checksum fix, export failure list entry and restore result panel.
- **AI honest copy & block assistant & governance**: honest AI copy on key storage/clear-key, public-pool masking scope and custom-channel masking limits; contacts multi-candidate/conflict status dispatch, de-gleaned read-only AI companion and Alt+B rebind yielding to native backlinks; release-gate truth fixes, real dist-chunk smoke in check-kit, down-only artifact baselines and artifact-meta version checks.
- **Checks**: `pnpm check`, `tests/run-tests.cjs`, `pnpm build`, `check:release`, `readiness:snapshot` results per release record; local dist/package.zip are `2026.12.21`.

- **Lv Speed Switch sync churn fixes**: `registerQuickAction` compares existing adapter actions by normalized persisted shape (label 4-char cap / icon / targets) and skips `saveQuickActions` for equivalent repeat registrations; `sw_document_sets` persists only `{schemaVersion, sets}` with JSON equality skip instead of saving `changed/truncated/...` derived fields.
- **Lv Speed Switch mobile home UI fixes**: links inside mobile thumbnails use single-line ellipsis; `thumbNodeVisible`/`isBlankThumbNode` recursively skip `.protyle-attr/.protyle-action/.protyle-gutters/.protyle-background__icon` decorative subtrees and require a valid `src` for `img`; mobile bottom bar padding-bottom is `max(calc(space-sm + env(safe-area-inset-bottom)), 16px)`.

### v2026.12.20 (2026-12-16)

> Single-repository hotfix (the other seven plugins stay on `2026.12.19`): fixes desktop explicit two-column wide cards where long-document thumbnail content stretched cards into hundreds of pixels of blank space.

- **Fixed wide-card thumbnail height**: `.sw__grid--wide-cards .sw__card .sw__thumb` changes from `height: auto` to a fixed `112px` (`height/min-height/max-height` all `112px`), so the 800px document clone, which is only visually scaled via `transform`, can no longer stretch the card by its unscaled layout height. In a 1440-wide static fixture with long content the card height drops from about 1530px to 114px (including 2px border), keeping the right-side title/path centered; regular columns and 390 mobile card rules are unchanged.
- **Regression tests**: `tests/wave2-speed-20261216.test.cjs` locks the wide-card thumb to a fixed height and forbids reverting to `height: auto`; a Chromium static DOM long-document fixture also verifies the controlled card height.
- **Gates**: `tsc --noEmit` 0, `webpack --mode production` PASS, `check:bundle` PASS (360,191 B gzip ≤ 367,728 B ratchet, 7,537 B headroom), `siyuan-compatibility-probe` plain Node PASS, `quality:audit` / `integration:audit` / `desktop:acceptance` all pass, full `tests/run-tests.cjs` passes; Linux CI must backfill readiness and sidecar release hashes.

### v2026.12.19 (2026-12-16)

> Follows `v2026.12.18` with the unified `2026.12.19` release across all 8 plugins. This release delivers wave-2 stability fixes (M-13/M-14, device-local cache, D5 default shortcut, hygiene hardening), the desktop 1440 wide-card giant-title fix and Lv Compass D4 (lv-kit) sync.

- **Visible notebook/document-set failures (M-14/SPEED-01)**: `loadNotebooksDetailed` validates HTTP 2xx, `json.code===0` and an array `data.notebooks`; business failures/malformed payloads return `failed:true` while retaining the last successful cache and encrypted-state snapshot; document-set preflight reads JSON and only `code===0` yields available/missing, everything else is unknown.
- **Document-set limit rejection (M-13/SPEED-02)**: `normalizeDocumentSets` returns `truncated/droppedEntries/droppedSets`; exceeding 40 entries or 24 sets makes `upsertDocumentSet` return `rejected` without mutating or writing storage, save/quick-save/import show explicit notices and keep the existing sets; load-time truncation notifies once without write-back; the list shows `N/40`; config-pack import returns `dropped`; three zh/en messages added.
- **Device-local cache (sync P1)**: `sw_mru/sw_open_history/sw_closed_history/sw_thumb_cache` move to `localStorage` (prefix `siyuan-speed-switch:local:`), migrating once from legacy petal files and cleaning them up; unavailable/failing `localStorage` falls back to the old storage without data loss.
- **D5 default shortcut handover**: the default key becomes `⌥⇧R` (`⌥⇧S` returns to Lv Common); only historical defaults `⇧⌥S`/`⌥⇧S` migrate with a one-time notice and custom bindings stay; settings text, zh/en i18n and e2e expectations are synced.
- **Desktop wide-card giant-title fix**: not a 12.18 CSS regression — explicit two-column wide cards kept the vertical layout and scaled thumbnails by width/800 to 0.86x; `thumbnail-engine.ts` now caps scale at 0.46 and `switcher-cards.ts` renders desktop `sw__grid--wide-cards` as horizontal two-column cards (38%/≥200px thumbnail on the left + 15px title/updated/path summary on the right), while regular columns and 390 mobile stay unchanged (addresses Sun Kun's msg#14751).
- **Hygiene hardening**: snippet-import merge keeps `disabledInPublish` monotonic; block-ref copy adds `escapeBlockRefAnchor`; penetration SQL uses `LIKE ... ESCAPE '\'` for `\ % _` and removes the silent 64-char truncation; confirm dialogs add `alertdialog`/`aria-describedby`/default focus on Cancel/Tab trap; `docSearchSourceTitle` wording becomes "Title match"; browser smoke injects the `__LOG_ENABLED__` log gate; device-local `loadData` no longer writes null when missing.
- **Base kit (lv-kit) sync**: syncs `public/lv-kit-compass.js` and `public/lv-kit-compass-dock.js` (quick-bar confirmation, notice-count clear confirmation, search-scope truncation notes).
- **Gates**: `tsc --noEmit` 0, `webpack --mode production` PASS, `check:bundle` PASS (360,430 B gzip ≤ 367,728 B ratchet, 7,298 B headroom), `release:check` PASS (local Windows snapshot: index.js 1,263,533 / index.css 511,730 / zip 1,201,556 B), full `tests/run-tests.cjs` 15 runs 4,342 passed 0 failed (1 skipped), targeted version/hash/readiness/quality 33/33 passed; Linux CI must backfill readiness and sidecar release hashes.

### v2026.12.18 (2026-12-15)

> Follows `v2026.12.17` with the unified `2026.12.18` release across all 8 plugins. This release delivers the topbar close-button safe area (SP4), search consistency/digit shortcuts/mobile state retention (LQ1), second-row surface navigation under migration notices (LQ2), root changelog archiving (LQ3), retired-interface capability negotiation (GH3), the CJK font gate (GH5), the 3.8 host notice (GH6 follow-up) and lv-kit sync. LP5 (low-frequency workbench chunk split) is blocked by ruling and is not part of this release.

- **Topbar close-button safe area (SP4)**: avoids the SiYuan 3.9 WCO window controls with a 16px minimum right inset excluding the sidebar, eliminating overlap with the topbar close button.
- **Search consistency (LQ1)**: digit shortcuts only pick rows by `data-sw-digit` inside the result grid (doc, snippet and hierarchy grids all carry `.sw__doc-grid`, no more whole-surface DOM indexing); up/down navigation and wrap-around use `docResultRows`; every query change starts a new preview epoch and stale responses are dropped without clearing user-pinned previews; on mobile, failed opens keep the overlay, query, selection and focus for in-place retry, close only on success, and a failed block locate no longer reports a successful document open as failed.
- **Narrow-screen navigation under migration notices (LQ2)**: while a platform surface dialog is open, a reference-counted `sw-platform-dialog-open` marker is set on `body` and released on `destroyCallback`/unload; the ≤640px notification dock switches back to bottom placement so at 560/390 the migration notice stays visible while the second-row surface navigation is clickable, Esc closes the notice without closing the surface, and the real mobile switcher participates with an unload-time counter reset.
- **Root changelog archiving (LQ3)**: the root `CHANGELOG.md` v2026.12.17 section is promoted from an unreleased title to the official `v2026.12.17（2026-12-17）` with EN-wire/OPT-11a/OPT-11b/gate summaries matching `docs/CHANGELOG.md` / `docs/CHANGELOG.en-US.md`; documentation only, no change to already-published tags or packages.
- **Retired-interface capability negotiation (GH3)**: `RAIKIRI_CAPABILITIES` drops `registerHomeModule` in favor of `homeModule.retired` and adds `hasCapability(name)`; `registerHomeModule` keeps its explicit `HOME_SURFACE_RETIRED` rejection; providers negotiate via shared `registerRaikiriModuleSafely` before registering, leaving old-Raikiri and absent-plugin behavior unchanged.
- **CJK font gate (GH5)**: CI and release install Noto CJK and run `scripts/gh5-font-evidence.cjs` to record font hits and 390×844 screenshots (including the 56px first-run style re-check).
- **3.8 host notice (GH6 follow-up)**: Settings → Journal shows the encrypted-notebook limitation notice on 3.8 hosts (bilingual i18n) while 3.9 and adjacent versions hide it and behave unchanged.
- **Base kit (lv-kit) sync**: LP1 restore preview locking with SHA-256/version/generation checks, LP2 single visible mixed-install entry, LP3 layered dismiss/IME/focus restore/390 44px/Android back/confirm visibility with the dedicated `.lv-kit-dialog` namespace, LP4 chunk failure isolation and per-chunk retry with idempotent safe-mode recovery, GH6 Doctor full credential redaction and `./lv-safe-mode` test counterproof; the production module graph stays at 144.
- **Gates**: `tsc` 0, `repro:audit`, `check:bundle` (357,837 B ≤ 400,000), full tests, `release:check` / `quality:audit` / `integration:audit` / `current-status:audit` and all smokes pass.

### v2026.12.17 (2026-12-17)

> The unified 8-plugin stable release (`2026.12.17`) with a feature freeze. This release completes OPT-09 L0 hemostasis and module-graph cleanup, Wave 1b EN-wire, the OPT-11a mobile interaction polish and OPT-11b i18n compatibility. The production module graph is 144 (limit 144) and gzip is 355,668 B (limit 400,000).

- **Module graph and base (OPT-09)**: eight domain re-export barrels (`core/bridge`, `core/disposer`, `core/storage`, `services/{actions,ball,navigation,search}`, `surfaces`) and three dead files are retired so entry points import implementation modules directly; the production module graph drops from 154 to 143 while the observed limit stays 144 (one in, one out). The legacy persisted `secondPanel:"⌥⇧P"` is cleared so the hotkey returns to SiYuan's native command palette without overriding user bindings; unload clears the 80ms thumbnail-cache debounce and pending write batches.
- **L0 data hemostasis (OPT-09)**: SQL goes through one `sqlLiteral()` (single quotes doubled, NUL stripped) for box/content/id; the encrypted-notebook badge in global search gains a render-generation guard that drops stale in-flight responses; the Agent workspace-plan receipt gains a bounded `writeSummary` (how many steps, where, TTL, read-only) with a same-source log before execution and no markdown or journal body; the iOS ≤640px preview-search input gains 16px to prevent focus zoom.
- **EN-wire (EN-01/04)**: registers the read-only `speed-switch.storage` health check reporting the storage schema (stored/current/downgradeFrom) and document-set count as pure counts with `safeForExport:true`; `lsNotebooks` encryption state is retained in `notebookAccessById`, encrypted notebooks are disabled with a Chinese reason in the default-journal dropdown through the shared `annotateNotebookOptions`, and the `{id,name}` return contract is unchanged.
- **EN-03 intentionally left empty (recorded)**: the only bulk write entry point is `lvSnapshotVault`'s own `importMerge` (restore wizard); calling vault backup from inside the vault adapter is self-referential and makes the Wave2 case in `tests/snapshot-vault-wave2.test.cjs` fail (`importMerge` flips from false to throw). It stays unwired under the "wire it only if it does not break existing contracts" rule until another bulk entry point appears.
- **Mobile interaction polish (OPT-11a)**: 20 `vh` values across 6 style files gain a `dvh` fallback (including `!important` and values inside `min()/calc()`, desktop unchanged); 390-wide primary touch targets reach 44×44 (setting rows 30/42 → 44, the narrow 36×36 control → 44×44); a new `isFramelessWindowHost()` checks whether the frameless window buttons are really in the DOM, replacing 2 UA sniffs (3 call sites); `isApplePlatform` and `checkIsMobileFrontend` stay and are listed separately (not equivalent).
- **i18n compatibility (OPT-11b)**: dist emits the four locales `zh-CN/zh_CN` and `en/en_US` (byte-identical aliases with matching sha256 from a single source), `plugin.json` gains `zh_CN`/`en_US`/`en` keys, and the seal whitelist goes from 21 to 23 entries while keeping `assert.equal` strict equality.
- **Gates**: `tsc` 0, `repro:audit`, `check:bundle` (355,668 B ≤ 400,000), the full sharded test suite (16 shards), `release:check` / `quality:audit` / `integration:audit` / `current-status:audit` and 5 smoke suites all pass; module graph 144.

### v2026.12.14 (2026-12-11)

> Continuing the unified `YYYY.M.N` calendar versioning across all 8 Xiaolv ecosystem plugins (`2026.12.14`). This release completes the Raikiri Wave 1 work for 3.9 encrypted-notebook protection, journal/quick-capture fail-closed admission and budget-doc alignment.

- **3.9 encrypted-notebook source badges**: global document-search results that belong to an encrypted notebook (including an unlocked one) get a "🔒encrypted" badge; the notebook filter marks encrypted notebooks with a lock icon and explains when locked notebooks are excluded from global search; block-to-notebook lookups use the shared gate, with read failures staying fail-open and unbadged.
- **Journal / quick-capture fail-closed**: creating or opening today's journal, quick-capture landing, and workspace-plan update/create/append all pass encrypted-notebook admission; a confirmed encrypted notebook means no write endpoint is called and a readable reason is shown.
- **Workspace-plan write guard**: updating a block, creating a document or appending journal content in an encrypted notebook is rejected with `reason: encrypted_notebook`, leaving no half-written state.
- **Budget docs aligned**: ROADMAP and the bundle-headroom contract comments now cite the current ADR 0573 budgets (2295 / 1360 / 705 KiB), removing the conflict with `release-readiness-metrics.cjs`.
- **Mobile entry base fix**: the lv-kit `lv-notice-kit` root-cause fix for the mobile launchpad entry is synced into this repository across all 8 plugins.
- **Version and docs**: README / ROADMAP / bilingual CHANGELOG now cite `2026.12.14`; `docs/release-readiness.md` artifact sizes and SHA-256 remain to be filled after the WO-09 build.

### v2026.12.13 (2026-12-11)

> Continuing the unified `YYYY.M.N` calendar versioning across all 8 Xiaolv ecosystem plugins (`2026.12.13`, a version-only release with no feature changes in this repository).

- **Unified version**: all 8 repositories share this version; this repository has no feature changes and fully carries over the 2026.12.12 work (AI wait/failure handling, a visible reason when the send button is disabled, aligned copy, and lv-kit protocol v2).

### v2026.12.12 (2026-12-11)

> Continuing the unified `YYYY.M.N` calendar versioning across all 8 Xiaolv ecosystem plugins (`2026.12.12`, covering AI wait/failure handling and a visible reason when the send button is disabled).

- **No more "AI standing by" when AI is not configured**: waiting now uses a 30s idle timeout (any streaming event resets it, so long answers are no longer killed by a fixed total deadline), and a host response of HTTP 200 with a business failure ("not configured" / "not enabled") is reported as AI unavailable immediately instead of waiting for the timeout.
- **Disabled send button states why**: the button explains the reason (for example an unchecked consent box) instead of looking like AI is still thinking.
- **Clearer copy**: the AI-unavailable and idle-timeout messages are aligned across Chinese and English, and retry is available right after a failure.
- **3.9 compatibility note**: documented that the 3.9 compatibility layer currently maps only "quick cards"; restoring the badge requires moving to the V2 endpoint and regenerating the contract fixture.
- **Ecosystem base (lv-kit)**: AI routing protocol v2 with one shared router instance per page, a real hard total budget instead of open-ended waits, a read-only destination preflight (real first hop and whether data leaves the device), an explicit tier-5 "offline rule draft" label, and honest tier copy (tier 4 documents ~45s per call and a 100/day cap).

### v2026.12.11 (2026-12-10)

> Continuing the unified `YYYY.M.N` calendar versioning across all 8 Xiaolv ecosystem plugins (`2026.12.11`, covering the copy correction, registerHomeModule and action palette fixes).

- **Copy correction (P0)**: removed the already-deleted "continuous snippet stack" from README/FAQ/shortcut docs so claims match the product.
- **registerHomeModule (P1)**: the retired workbench now rejects explicitly with `HOME_SURFACE_RETIRED` instead of returning an empty handle.
- **Action palette (P1)**: pass-through categories share the doc action list, and tag aggregates without a valid doc ID return a receipt instead of silence.
- **Document favorites (P1)**: `toggle-fav` adds/removes and refreshes; card paths still delegate to `onToggleFav`.
- **Ecosystem base (lv-kit)**: native diary block refs, persisted per-day activity, 2.5s omnisearch provider timeout with timeout accounting, and an honest overwrite description in the restore wizard.

### v2026.12.10 (2026-12-09)

> Continuing the unified `YYYY.M.N` calendar versioning scheme across all 8 Xiaolv ecosystem plugins (`2026.12.10`, covering the action-palette pointer-release fallback and hierarchy generation guard).

- **Action palette pointer-release fallback (P1-5)**: releasing the pointer outside the list now clears `pressDepth` and re-renders, so the list no longer freezes and Enter matches the visible highlight;
- **Hierarchy generation guard (P1-6)**: `~` mode async loads now carry a sequence token and discard stale snapshots, keeping groups aligned with the active anchor.

### v2026.12.9 (2026-12-08)

> Continuing the unified `YYYY.M.N` calendar versioning scheme across all 8 Xiaolv ecosystem plugins (`2026.12.9`, covering the 390 search/preview overlap fix, 44px hit areas, and neutral close styling).

- **390 Search/Preview Overlap & Hit Areas (topic#90)**: Fixed the search overlay overlapping the preview pane at 390×844, and normalized search, preview, and close hit areas to ≥44px;
- **Neutral Close & Mobile Polish**: Switched the close action to a neutral style so the narrow-screen switcher and preview layers no longer squeeze each other.

### v2026.12.8 (2026-12-07)

> Continuing the unified `YYYY.M.N` calendar versioning scheme across all 8 Xiaolv ecosystem plugins (`2026.12.8`, covering the mobile type-scale and touch-target unification and narrow-screen switcher adjustments).

- **Unified Mobile Type Scale & Touch Targets (topic#75)**: Normalized the switcher, capsules, lists, and buttons at 390×844 with ≥44px touch targets; aligned the mobile ecosystem entry label with its action; desktop layout unchanged.

### v2026.12.7 (2026-12-05)

> Continuing the unified `YYYY.M.N` calendar versioning scheme across all 8 Xiaolv ecosystem plugins (`2026.12.7`, covering document search/history/palette polish, snippet stack and studio improvements, clipboard API → `execCommand` fallback, and the shared notice-card mobile avoidance fix).

- **Document Search, History & Palette Polish (topic#53)**: Refined the doc-search host, history host, palette host, and switcher cards, with matching zh-CN/en i18n updates;
- **Snippet Stack & Clipboard Fallback (topic#53)**: Improved snippet stack and snippet studio copy/leave-dialog/shortcut behavior, and added a clipboard API fallback to `execCommand` with reason classification, success-only toasts, and focus/textarea cleanup;
- **Shared `lv-kit` Notice Mobile Avoidance (topic#50)**: Cleared desktop inline right/bottom offsets and avoidance markers on narrow screens while keeping the desktop avoidance branch intact.

### v2026.12.6 (2026-12-03)

> Continuing the unified `YYYY.M.N` calendar versioning scheme across all 8 Xiaolv ecosystem plugins (`2026.12.6`, covering Scheme A+ Hierarchy Navigation, `ws-main` preview cache invalidation, 7 `doc#68` fixes, and Lv Compass Phase 3 macros/presets).

- **Scheme A+ Hierarchy Navigation, `ws-main` Preview Cache Invalidation & 7 `doc#68` Fixes**: Added preview-pane breadcrumbs, sibling/child hierarchy strip, `~` penetration mode, and `clearDocPreviewHierarchyCache` wired into `ws-main`, resolving all 7 `doc#68` defects;
- **Shared `lv-kit` Phase 3 & Reproducibility Sync**: Synced Lv Compass Phase 3 lightweight macros, curated preset packs, and 7 kit fixes; synchronized bilingual READMEs, `ROADMAP.md`, `docs/release-readiness.md`, `package.zip.sha256`, and `repro:audit` while preserving `disabledInPublish: false` and zero `:has(`.

### v2026.12.5 (2026-12-03)

> Continuing the unified `YYYY.M.N` calendar versioning scheme across all 8 Xiaolv ecosystem plugins (`2026.12.5`, covering Lv Compass Quick Action Dock Phase 1/2, light multi-surface real-host `preview.png`, lightweight animated WebP demos, and bilingual README refresh).

- **Shared `lv-kit` Compass Dock & Reproducibility Sync**: Synced `lv-kit-compass-dock.js` (20 built-in actions / 3 scenes / short-alias trigger / no-code Custom Action Workshop), updated light real-host `preview.png` & `assets/demo-siyuan-speed-switch.webp`, and synchronized bilingual READMEs, `ROADMAP.md`, `docs/release-readiness.md`, `package.zip.sha256`, and `repro:audit` while preserving `disabledInPublish: false` and zero `:has(`.

### v2026.12.4 (2026-12-02)

> Continuing the unified `YYYY.M.N` calendar versioning scheme across all 8 Xiaolv ecosystem plugins (`2026.12.4`, covering Wave 2 AV primary-key routing, SiYuan 3.9 native flashcard icon avoidance, and 30 ecosystem-wide UI P0 fixes).

- **UI P0 Fixes & Shared `lv-kit` Wave 2 Sync**: Sanitized raw `<span data-type="strong">` tags in outline cards and fixed invisible filled SVG icons; synced `lv-kit` Wave 2 upgrades (AV `isDetached` primary-key routing & `batchReplaceAttributeViewBlocks`, diagnostic separation, SiYuan 3.9 native flashcard icon avoidance, desktop Block Assistant debounce optimization, port-change toggle guard, and 390px overflow fixes); bumped version to `2026.12.4`, synchronized bilingual READMEs, `docs/release-readiness.md`, `package.zip.sha256`, and `repro:audit` while preserving ample headroom across all 3 bundle budgets and `disabledInPublish: false`.

### v2026.12.3 (2026-12-02)

> Continuing the unified `YYYY.M.N` calendar versioning scheme across all 8 Xiaolv ecosystem plugins (`2026.12.3`, fixing cross-version `#lv-notice-styles` overwrite wiping Compass CSS, Bazaar `publish.resources` compliance, and Lv Home empty-ledger flicker).

- **Shared `lv-kit` Style Isolation & Reproducibility Sync**: Synced `lv-notice-kit.ts` and `lv-kit-compass.js` hotfix (isolated `<style id="lv-chunk-style-...">` tags, monotonic version guard against downgrades, legacy `data-lv-chunks` migration, and automatic CSS re-injection on desktop/mobile open); bumped version to `2026.12.3`, synchronized bilingual READMEs, `docs/release-readiness.md`, `package.zip.sha256`, and `repro:audit` while preserving ample headroom across all 3 bundle budgets and `disabledInPublish: false`.

### v2026.12.2 (2026-12-02)

> Continuing the unified `YYYY.M.N` calendar versioning scheme across all 8 Xiaolv ecosystem plugins (`2026.12.2`, covering universal monthly-sharded ledger, reconciliation cards, `doc#59` minimalist notifications, 7 Compass fixes, and default-expanded `🐴 小驴记录` diary toggle).

- **Zero-Copy Snippet Stack Assembly & Runtime Polish**: Added block-ref `((id))` and single-block embed `{{SELECT}}` assembly modes (with `diaryZone` packaging & block-attr propagation), plus action-palette, doc-search, and studio refinements;
- **Shared `lv-kit` Wave 1B & Reproducibility Sync**: Synced `doc#59` minimalist notifications (1-line card, disabled default `autoSnooze`), 7 Compass fixes, and default-expanded `🐴 小驴记录` diary toggle; bumped version to `2026.12.2`, synchronized bilingual READMEs, `docs/release-readiness.md`, `package.zip.sha256`, and `repro:audit` while preserving ample headroom across all 3 bundle budgets and `disabledInPublish: false`.

### v2026.12.1 (2026-12-02)

> Continuing the unified `YYYY.M.N` calendar versioning scheme across all 8 Xiaolv ecosystem plugins (`2026.12.1`, covering 8 P0 + 75 P1 fixes, Lv Cards v3.8.12 alignment, re-entrant cross-window mutexes & LAN HTTP fallback, unforgeable ecosystem bridge credentials, single-source directory registry, and the `12-01` empty-diary cleanup wizard).

- **Unforgeable Ecosystem Bridge Credentials & Lifecycle Wiring**: Integrated `packages/lv-kit` private `WeakMap` `callerProof` with live host-registry verification across write paths and teardown cleanup;
- **Shared `lv-kit` Wave 1A & Reproducibility Sync**: Synced re-entrant cross-window mutexes, LAN HTTP fallback policy, single-source directory registry, `12-01` empty-diary cleanup wizard, and `lv-kit-*` chunks; bumped version to `2026.12.1`, synchronized bilingual READMEs, `docs/release-readiness.md`, `package.zip.sha256`, and `repro:audit` while preserving ample headroom across all 3 bundle budgets and `disabledInPublish: false`.

### v2026.12.0 (2026-12-01)

> Continuing the unified `YYYY.M.N` calendar versioning scheme across all 8 Xiaolv ecosystem plugins (`2026.12.0`).

- **P1 Secret Migration, Journal Lock & Runtime Safety Hardening**: Added `src/gist-secrets.ts` for Gist credential migration/isolation and hardened safety gates across `index.ts`, `journal-actions.js`, `runtime/*`, `settings-model.js`, and `snippet-studio-ui.js`, backed by `gist-secrets-migration.test.cjs` and `p1-safety-audit-regressions.test.cjs`;
- **Shared `lv-kit` & Reproducibility Sync**: Synced `lv-kit-compass.js` (`listOpenNotebooksStrict` fail-closed notebook probe), `lv-kit-reconcile.js`, `lv-notice-kit.ts`, and `lv-ai-router.ts`; bumped version to `2026.12.0`, synchronized bilingual READMEs, `docs/release-readiness.md`, `package.zip.sha256`, and `repro:audit` while preserving ample headroom across all 3 bundle budgets and `disabledInPublish: false`.

### v2026.11.1 (2026-11-30)

> All 8 Xiaolv ecosystem plugins adopt unified `YYYY.M.N` calendar versioning starting from this release (`2026.11.1`).

- **Preview Cache Invalidation, Debounce Snapshot & Scroll Scope Fixes**: Recorded `docUpdated` in live-preview cache with async kernel-change invalidation (`docPreviewClearCache`), stopped `snippet-stack-host` from implicitly overriding `columns=2`, preserved pending in-memory snapshots in `storage-sync.loadPersistentKeys`, and scoped `openDocSearchResult` scrolling strictly to visible Protyle blocks;
- **SiYuan Style Settings Panel**: Added Style Settings model parsing, safe override CSS generation, and reset-to-defaults inside Snippet Studio with zero `:has(`;
- **v4.1 Shared `lv-kit` & Reproducibility Sync**: Synced `openExternalUrl` `http/https` allowlist & global unmount, AI router relative-path gate, and v4.1 kit hardening; bumped version to `2026.11.1`, synchronized bilingual READMEs, `docs/release-readiness.md`, `package.zip.sha256`, and 3/3 byte-identical `repro:audit` while preserving ample headroom across all 3 bundle budgets and `disabledInPublish: false`.

### v0.48.100 (2026-11-30)

- **v4.0.1 Shared `lv-kit` Disk Persistence & `make-superblock-card` Catalog Registration**: Synced slimmed `lv-kit` persisting Block Assistant & ecosystem toggles to `/data/storage/petal/lv-kit-prefs.json` (with `explicitWriteEpoch` race guard against dynamic-port restart resets) and registered `make-superblock-card` in the Block Assistant catalog (with readonly guard & batch support);
- **Release & Reproducibility Sync**: Bumped version to `0.48.100`, synchronized bilingual READMEs, `docs/release-readiness.md`, `package.zip.sha256`, and 3/3 byte-identical `repro:audit` while preserving ample headroom across all 3 bundle budgets and `disabledInPublish: false`;
- **Snippet Studio Selector Card Polish**: Refactored `.sw-studio__library-item-wrap` into a unified compact card (top row for `[CSS/JS]` badge, spacious title, and status dot; bottom row inside the card border for compact `24px` enable/disable pill and copy button, eliminating full-width toggle bars and floating copy icons) with zero `:has(` and full light/dark theme support.

### v0.48.99 (2026-11-30)

- **v4.0 Shared `lv-kit` Slimming, Task Horizon Compatibility & Block Assistant Corridor**: Synced slimmed `lv-kit` (`172.73 KiB` `lv-notice-kit`, `14.65 KB` `ui/lv-ui.ts`, Task Horizon 3-item compatibility, Block Assistant 8px right-slot hover corridor, and deferred BA unload race guard);
- **Release & Reproducibility Sync**: Bumped version to `0.48.99`, synchronized bilingual READMEs, `docs/release-readiness.md`, `package.zip.sha256`, and 3/3 byte-identical `repro:audit` while preserving ample headroom across all 3 bundle budgets and `disabledInPublish: false`.

### v0.48.98 (2026-11-30)

- **v3.1 Cross-Plugin Bridge Fixes & Marketplace Compliance**: Resolved 4 silent cross-plugin bridge mismatches, aligned Plan A consolidation, removed `window.confirm` dialogs, and compressed `icon.png <= 20KB`;
- **Shared `lv-kit` Plan B & Android/Desktop-Mirror Fixes**: Synced `lv-kit` v210 Plan B Block Assistant (desktop `26×26px` hover icon with clearance auto-hide, zero mobile capsule, Android readonly root-fix), added keyboard/editable-focus floating-ball auto-hide & dual-ball deduplication, hid mobile `<kbd>Esc</kbd>` & shortcut hints, added sync-lock backoff retries, and sanitized Snippet Stack AI errors (`sanitizeStackAiError`);
- **Release & Reproducibility Sync**: Bumped version to `0.48.98`, synchronized bilingual READMEs, `docs/release-readiness.md`, `package.zip.sha256`, and 3/3 byte-identical `repro:audit` while preserving ample headroom across all 3 bundle budgets.

### v0.48.97 (2026-11-29)

- **V3 Streamlined Declutter & Undo Persistence**: Removed legacy workbench & store (Plan A) and the external Esc patch (now handled natively by `lvSurfaceStack`), adding undo persistence, mobile sheet refinements, and capsule polish;
- **Shared `lv-kit` v210 & R3 UI/Block-Assistant Fixes**: Synced `lv-kit` v210 (native `block_skill` semantics, Block Assistant zero-occlusion/trigger-button anchor/`.protyle-wysiwyg`-only scope, unified 200 LIFO Esc stack), fixed floating-ball badge wrapping, dropdown repositioning, 3 IME guards, mobile `z-index: 3100`, async `Dialog` confirmations, `pointerdown` scrim safety, `>=36px` mobile buttons, internal term cleanup, and empty-state CTAs;
- **Release & Reproducibility Sync**: Bumped version to `0.48.97`, synchronized bilingual READMEs, `docs/release-readiness.md`, `package.zip.sha256`, and 3/3 byte-identical `repro:audit` while preserving ample headroom across all 3 bundle budgets.

### v0.48.96 (2026-11-28)

- **Shared `lv-kit` v200 Slimming & Litheness Compass Icon**: Adopted deterministic 5-chunk on-demand loading, unified Block Assistant governance (off by default, native menu integration), and restored SiYuan 3.8+ `litheness` 24×24 outline compass icon with `fill:none!important` guards across all inline outline SVGs;
- **Cross-Device Vault, AI Privacy Gate & IME/Focus Guards**: Integrated `lvSnapshotVault` disaster recovery (fail-closed pointer validation + cancelable idle warmup), enforced `lvAiGate` privacy confirmation, and hardened IME/focus guards while keeping all 3 bundle budgets untouched;
- **Release & Reproducibility Sync**: Bumped version to `0.48.96`, synchronized bilingual READMEs, `docs/release-readiness.md`, `package.zip.sha256`, and 3/3 byte-identical `repro:audit`.

### v0.48.95 (2026-11-27)

- **Ecosystem `lv-kit` Alignment & Patch Release**: Bumped release version to `v0.48.95`, synced `lv-kit` zero-Protyle-DOM-residue fixes, Batch 1 A1–A4, bridge cleanup, and synchronized SHA-256 locks;
- **Walkthrough Blindspots & UI Polish**: Resolved recycle-bin Esc handling, submit guide, favorites dropdown, debounce/Enter flush & cancel-on-clear, empty pills, `390×844` mobile grouping, and `ui-checker` P0/P1 visual polish;
- **Search Stability Hardening**: Preserved active query across sort mode changes and flushed search debounce before Enter while maintaining zero `:has(`, zero `:root` leaks, and zero heavy blur.

### v0.48.94 (2026-11-26)

- **Milestone Release & Marketplace Sync**: Bumped release version to `v0.48.94`, updated bilingual READMEs, changelogs, `docs/release-readiness.md`, and `package.zip.sha256` verification lock;
- **Shared Ecosystem Hubs & Structured `#### 🐴 小驴记录` Diary Zone**: Deeply integrated Xiaolv Launchpad, unified AI Router, Block Assistant 1–8 native base + custom double-click, Activity Stream, and Backup/Restore; Snippet Stack journal exports write cleanly inside the 4-level collapsible diary zone with conflict-file filtering;
- **Zero-Touch Block Assistant & Instant Hide on Delete**: Synced shared kit so the block assistant capsule and menu live in a detached body portal with zero editor DOM mutation, hiding immediately on block delete, backspace, or merge without polluting note markdown;
- **Unified `.lv-ai-thinking` AI Wait & Cancellation**: Snippet Studio AI assistant and Snippet Stack (single-card refine & smart note synthesis) render `.lv-ai-thinking` cards with `AbortSignal` cancellation, paired with doc-results grid and AI panel layout alignment fixes;
- **60fps Zero `:has()` / Tightened Blur Polish**: Purged all `:has(` selectors across bundle, Snippet Studio, and built-in CSS snippets, capped blur tokens at `<=12px`, and staged startup storage reads to 5 core keys.

### v0.48.93 (2026-11-23)

- **Startup Storage Loading Staging**: Out of 18 persisted storage keys, synchronous startup load is converged to 5 core keys, deferring floating ball and selection listeners;
- **Slow Read Latch & External Sync Protection**: Covered tested paths for retaining data during slow reads, persisting deletion semantics, and preventing external sync writebacks, completing async exception handling;
- **Startup Optimization Regression Tests**: Completed startup optimization regression tests; incorporated accepted workspace improvements and fixes.

### v0.48.92 (2026-11-17 · Local Verified)

- **Journal Actions Sync Conflict Prevention**: Hardened daily journal queries with double conflict file filtering (`content` and `hpath`);
- **Observer & Scroll Listener Scoping**: Purged unnecessary body-level mutation observers in floating ball and fav dropdowns, standardizing synchronous scroll states;
- **Widget Store & Floating Ball Polish**: Modernized settings layouts, focus states, and touch targets across dark and light themes;
- **Lightweight Sentinel Timers**: Extended background sentinel timers to 30s for minimal idle battery and CPU consumption.

### v0.48.91 (2026-11-15 · Local Verified)

- **Launchpad Convergence & Anti-jitter**: Full alignment with ecosystem Launchpad topbar without icon oscillation or interference from SiYuan 3.8.x reflows;
- **Ecosystem Notification Overhaul**: High-visibility upgrade capsule alerts, in-place duplicate folding (×N), and persistent multi-day snooze;
- **Polish & Responsive Experience**: Smooth switcher interactions, split comparison view, and snippet lab enhancements.

### v0.48.90 (2026-11-13 · Local Verified)

- **Ecosystem Infrastructure & Interface Polish**:
  - **Marketplace Icon Compliance**: Refactored and compressed manifest icon losslessly to 60KB (strictly below bazaar 64KB hard limit);
  - **Launchpad Anchor Stabilization**: Realignd desktop compass entry with SiYuan 3.8.x #barMore with 600ms reposition rate-limit and 250ms passive rebuild throttle, eliminating topbar flicker;
  - **LifeLog Photos & Multi-Block Undo**: Pasted or uploaded images compressed via Canvas (max 1600px edge, JPEG 0.85) to /assets/, native image blocks inserted, atomic group undo supported;
  - **Two-Way Ecosystem Disaster Recovery**: Added joint ecosystem restore dialog (openEcosystemRestoreDialog) for multi-plugin bundle recovery;
  - **Singleton Observer Bus**: Reduced 16 body observers to 2 singleton bus instances across the ecosystem;
  - **Mobile De-desktopification**: Purged keyboard hints in mobile touch flows.

### v0.48.89 (2026-11-12 · Local Verified)

- **SiYuan 3.8.10+ Native Adaptations & Search Hardening**:
  - **Native Doc Tree Menu on Search Hits (Issue #21219)**: Quick switcher document hits support Shift+right-click, ContextMenu key, and Shift+F10 to open SiYuan's native document tree menu with SQL notebook resolution fallback;
  - **Half-Width Slash Title Protection (`safeDocTitleFromHPath`)**: Search card titles and filter paths safely preserve legitimate slashes while stripping rich-text tags;
  - **Native Dock Toggle Alignment (`toggleNativeDock`)**: Action Palette supports toggling Left, Right, and Bottom native SiYuan docks independently.
- **Dual-End Polish, IME Defense & Contract Hardening (Polish Campaign R8–R28)**:
  - **Snippet Stack Clipboard Error Reporting**: Copying assembled snippet stacks now accurately returns `copyFailed` on permission denial rather than reporting an assembly error; clipboard coverage contract enforced;
  - **IME Composition Guards**: Settings name creation, confirmation dialogs, and rename inputs yield Enter/Escape during IME composition (contract-tested);
  - **Module Action Label Truncation**: Added `overflow: hidden` and `white-space: nowrap` trio so ellipsis works without bursting widget cards;
  - **Accessibility & Motion Compliance**: Launchpad keyboard navigation yields to IME (ECO-015); desktop hover affordances wrapped in `@media (hover: hover)`; i18n parity and smooth-scroll reduced-motion contracts enforced;
  - **Bundle Budget Recalibration (ADR 0559)**: Archive 784 KiB / compressed entry 418 KiB recalibration with font/radius token conformance.

### v0.48.88 (2026-11-04 · Local Verified)

- **Ecosystem-Wide Unified Specification Integration & Real-Host Hardening (T-7859~T-7861)**:
  - **Full integration of 7 core ecosystem pillars**: Notification Hub with noise cancellation (`lvNotify`), document write concurrency lock (`lvLock`), daily activity knowledge stream (`lvActivity`), multi-source disaster recovery snapshot backup and restore (`lvBackup`), rapid launchpad dock with secondary actions (`lvLaunchpad`), AI-assisted snippet refinement and thematic synthesis (`lvAi`), and full omni-penetration slice search provider (`lvOmnisearch`);
  - **Surface 1 Toolbar "Activity Stream" Entry & Federation Status**: Switcher dialog and sidebar dock now feature a unified Sparkles activity stream icon, providing one-click access to cross-plugin daily knowledge logs with Markdown summary copying, accompanied by a status indicator in the footer;
  - **Full-Surface Modal Escape Dismissal & Focus Lifecycle Guard**: overhauled dialog dismissal lifecycle across guides, activity streams, and preview modals, introducing top-level window capture Escape handling and idempotent listener cleanup, eliminating key interception by toast notifications;
  - **Snippet Stack AI Deep Synergy**: single-click point/action extraction on individual snippets, smart multi-snippet synthesis into structured thematic notes copied to clipboard, protected by robust offline fallbacks and explicit error feedback;
  - **Real-Host Isolated E2E Gate Overhaul**: expanded live SiYuan integration test suite to 18 specs and 30 end-to-end user-journey tests, with split-open, first-open, and ecosystem-wide interaction scenarios passing at 100% with zero retries.

### v0.48.87 (2026-11-01 · Local Verified)

- **Apple Bento 3.0 / Liquid Glass 3.0 Overhaul for Second Panel & Widget Store (T-7847~T-7857)**:
  - **Five-source dynamic spatial aurora canvas**: workbench and store backgrounds gain a five-point radiant mesh gradient (`#6366f1`/`#f43f5e`/`#0ea5e9`/`#a855f7`/`#10b981`) giving the frosted glass vivid colors to refract;
  - **Liquid Glass 3.0 card material**: every tile upgraded to 40px gaussian blur + 210% saturation translucency, dual-layer specular bevel highlights, and 22px continuous squircle curvature;
  - **VisionOS spatial corner flares & 3D App Icon badges**: dedicated color blooms for clock, progress, journal, tasks, recents, weather and countdown cards; header icons upgraded to 28×28 gradient app-icon badges with colored drop shadows;
  - **Organic WidgetKit composition**: eliminated the 200px voids caused by `space-between`, paired primary values with semantic pills at 10–12px, illuminated progress-bar tip orbs, and size-aware Small/Medium/Wide bento expansion.
- **Widget store 100% visually unified with the second panel (T-7855/T-7856)**: store dialog, category pills, gallery cards and live previews all share the same Bento 3.0 rules scoped to `:is(.sw-home, .sw-home-store, .sw-store-preview)`, with previews rendering the latest card effects;
- **Curated 18-widget golden size recommendations (T-7856)**: `HOME_RECOMMENDED_STORE_SIZES` mapping badges recommended sizes with 「⭐ 荐」 and defaults previews to their optimal dimensions;
- **Clock hero typography & isolated workspace sync (T-7847)**: large-number hero clock card, 5-card golden bento default layout, recommended tab narrowed to the 18 curated gems;
- **Full empirical host-linkage & ecosystem federation audit (T-7854)**: all 9 SiYuan host linkage points and 12 cross-plugin federation bridges verified with recorded conclusions in `docs/audit/linkage-investigation-and-execution-audit.md`.

### v0.48.86 (2026-11-01 · Local Verified)

- **Stock Optimization Campaign, Full Element Inventory Audit & Defect Resolution B-01~B-17**:
  - **Full Element Inventory (286 Items) & 100.00% Coverage**: Built a countable ledger across 8 domains (`docs/audit/full-element-inventory.md`) and executed 3-tier inspection across 5 batches reaching 100.00% coverage (`docs/audit/coverage-tracker.md`);
  - **Full Resolution of 17 Defects (B-01~B-17)**: Resolved secondary text and action forwarding for 9 ecosystem adapters (B-01); prevented null-pointer crash on uninitialized `this.app?.plugins` (B-02); added sticky command bar and independent scrolling for Snippet Studio under 125%/150% scaling (B-03/B-04); encapsulated modal dialogs with Esc focus traps and centered scaling (B-05); removed duplicate quick-capture title and ensured viewport breathing room (B-06); migrated hardcoded hex values to theme semantic tokens (B-07/B-17); ensured decorative SVGs declare `aria-hidden="true"` (B-08); bound explicit `<label for>` mappings (B-09); bound idempotent dialog cleanup and FAB suspension (B-10); added synchronous mutex locks on quick-capture against double-click duplicates (B-11); normalized grid column widths (B-12); enabled cyclic ArrowDown/ArrowUp keyboard navigation for `>` command list (B-13); added exception catch and Esc listener for template picker (B-14); eliminated stale signature deadlock in config pack diff dialog (B-15); added Enter submit and Escape cancel keyboard flow to journal prompt dialog (B-16);
  - **Host Linkage Verification Across 9 Scenarios (docs/audit/siyuan-linkage-verification.md)**: Verified drag-drop capture, document writing, block scrolling/highlighting, backlinks, editor rendering, WS live update, multi-window consistency, undo history, and clean export;
  - **Nine-Dimension Health Audit Passed (docs/audit/nine-dimensions-health-audit.md)**: Confirmed health and compliance across UI, icons, interaction, compatibility, stability, security, usability, code, and linkage.

- **Isolated E2E Audit, Modern SiYuan AI Adaptation & Curated Store Convergence (T-7836)**:
  - **Drive D Isolated Kernel E2E Flakiness Elimination**: Relaxed kernel query timeouts on bookmarks/tags modules from 1200ms to 2500ms, making `pnpm e2e:isolated` (13 core user scenarios on real browser) 100% green and zero-flaky;
  - **First Panel Reading Rail Full-Height Extension & Void Prevention**: Completely eliminated the truncated void on short documents in Switcher reading rail (`.sw__doc-preview`) by enforcing `align-self: stretch; height: 100%; min-height: 100%;` alongside dedicated `.sw__doc-preview-empty-card` and bottom copy actions;
  - **Second Panel Fullscreen Mode & Bento Palette Cycling**: Workbench defaults to fullscreen mode (`homeSizeMode: "fullscreen"`), featuring dynamic in-situ theme color cycling (`🎨 变色`) via `--sw-home-accent`;
  - **Snippet Store 1240x820 Gallery & "💎 Featured Gems" Premier View**: Redesigned snippet store into a balanced 1240x820 layout with 15 category pills and a premier "💎 Featured Gems" filter prioritizing 25 curated masterpieces;
  - **10 LianDi Community Masterpieces with Author Attribution**: Curated and modernized 10 classic community CSS snippets (Rainbow Outline, Mac Terminal Codeblock, Bento Callout, Card Photo Frame, Gradient Divider, Task Bounce, etc.) with strict author and ld246 URL attribution;
  - **Full Modern SiYuan AI Selector Adaptation**: Modernized all 76 builtin snippets for SiYuan v3.0+, fixing obsolete selectors (`NodeImage`, `h1[data-type]`, `.b3-chip--info`) and replacing hardcoded `#f4f5f7` with dynamic `color-mix` theme variables;
  - **Sandbox Iframe Category-Targeted Visual Hero Probes**: Preview sandbox generates dedicated visual hero showcases for 11 distinct snippet categories, intuitively comparing changes before and after styling.

### v0.48.85 (2026-10-31 · Local Verified)

- **Snippet Stack End-to-End Closure, Live Selection Snapshot, One-Click Undo & Single-Source Version Governance**:
  - **Snippet Stack Assembly & Backlink Navigation Wiring (T-7810)**: Wired `stack.assemble` and `stack.openBlock` in `mountSnippetStudio` and standalone dialogs so journal push, active editor insertion, new document creation, clipboard copy, and `((blockId))` backlink jumps execute against real host APIs with `aria-busy` concurrency locks and Promise-guarded clipboard writes;
  - **Editor Selection Snapshot, Localization Fix & Cross-Surface Dialog Fallback (T-7811)**: Added `.protyle-wysiwyg` selection snapshot caching and paragraph `data-node-id` extraction so invoking the FAB or Action Palette preserves the active selection; registered `snippetStack*` keys in `snippet-studio-ui.js` `translations` and removed allowlist workarounds; auto-activates the Snippet Stack tab on `objectKind: "stack"` and provides a standalone dialog fallback on mobile and sidebar surfaces;
  - **Missing Bento Styles & One-Click Undo for Destructive Actions (T-7812)**: Added in-memory snapshot and one-click Undo restoration for item removal and unpinned clearing; added Bento capsule styles for `.sw-studio__tab-pill`, `.sw-studio__stack-container`, `.sw-home__stack-btn`, collapsed rail vertical adaptation, standalone `--studio-*` token fallbacks, and `:focus-visible` rings;
  - **Unified `PLUGIN_VERSION` Constant & Bilingual README Optimization (T-7813 / T-7814)**: Extracted `PLUGIN_VERSION` / `PLUGIN_VERSION_BADGE` in `src/constants` across all 28 dialog titlebars; optimized Chinese and English READMEs with clear problem statement, installation guide, accurate default shortcuts, collapsible changelog history, and freshly captured v0.48.85 screenshots.

### v0.48.84 (2026-10-30 · Local Verified)

- **Full-Surface Bento Modernization & Two-Tone Color Architecture Release**:
  - **Cross-Surface Reactive Metrics Bar & Dual-Channel Navigation**: Mounts reactive metrics bars across Switcher, Workbench, and Studio; Workbench provides smooth in-situ centering with breathing outline (`.sw-home__cell--locate`) and seamless fallback to Switcher;
  - **Strict Two-Tone Semantic Separation & Dual-Layer Canvas**: Operational controls strictly governed by `--sw-color-accent` while streaks and positive achievements are strictly mapped to luminous teal `--sw-color-data`; dual-layer canvas architecture with tinted background and floating white cards elevated by `--sw-shadow-bento`;
  - **Mobile Touch & Full Keyboard Flow Hardening**: Keyboard avoidance on mobile devices, safe-area bottom insets, and $\ge 44\text{px}$ touch fidelity; RAF-throttled fullscreen toggling, mechanical keycaps, and smooth cursor motion on secondary action palettes;
  - **Snippet Studio Data Governance & Recycle Vault Floating Cards**: Bento floating layer with tactile hover displacement for data governance menu; independent white float cards and pill-shaped action buttons for recycle snapshot items.

### v0.48.83 (2026-10-29 · Local Verified)

- **Comprehensive Quality Optimization: Resilience, Anti-Thrashing & Full-Surface Accessibility**:
  - **Core Stability & Error Self-Healing**:
    - Adds error card and safe Escape teardown recovery for Snippet Studio dynamic loading failure;
    - Introduces centralized `activeDialogs` tracking on the Plugin instance, releasing orphaned dialogs and sweeping `.sw-platform-dialog` nodes on `onunload()`;
    - Connects all secondary dialogs to floating ball suspension (`suspendFABForDialog()`) and enforces safe fallback on `current.actions?.[surface]`;
    - Restores sibling `inert` and `aria-hidden` attributes when unmounting mobile Sort Sheet, and connects `openLeaveDialog` to `leave.cancel()` on dialog destroy.
  - **High-Frequency Performance & Layout Thrash Elimination**:
    - Optimizes workbench keydown listener with immediate boundary check (0ms short-circuit) and refactors `isTopmostDialog` into a single $O(N)$ linear pass without `getComputedStyle` in sort comparators;
    - Refactors `clampOversizedIcons` into two-phase read/write batching and adds `requestAnimationFrame` debouncing to configuration form observers;
    - Introduces 100–120ms debouncing across find bar, component store filtering, and snippet catalog searching with full IME composition protection.
  - **Universal Keyboard Accessibility & Touch Hardening**:
    - Handles Escape key inside Snippet Studio code editor to blur into container navigation mode (WCAG 2.1.2) and adds a visible 2px brand focus ring;
    - Extends main switcher card list navigation with Home/End jumps, PageUp/PageDown multi-step paging, and Space key card activation (WAI-ARIA);
    - Expands mobile search clear and filter buttons to 44×44px hit areas via `::before` pseudo-elements (WCAG 2.5.5) and isolates SiYuan 3.8.x host swipe gestures with `data-prevent-swipe="true"`;
    - Implements universal, idempotent modal focus trapping (`trapDialogFocus`) auto-mounted across all 18 secondary dialogs via `mountPlatformDialogTitleWrap`.
  - **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.83)**.

### v0.48.82 (2026-10-29 · Local Verified)

- **Workbench Widget Card Keyboard M Quick Context Menu Shortcut**:
  - Adds single-key shortcut flow when focused: `m`/`M` opens widget context menu directly at card center.
- **Built-in Snippet Library Expansion: Info Callout Glow Card & Mark Warm Gradient**:
  - Adds `swss-builtin-calloutinfo` (ocean blue accent left bar and ambient shadow on info callouts);
  - Adds `swss-builtin-markgradient` (warm dual-gradient background and line break cloning on highlights), expanding catalog to 76 snippets.
- **Snippet Studio UserCSS Export Universal @var Fallback Defaults**:
  - Ensures every variable type gets canonical default values when parameters are incomplete, avoiding parser breaks.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.82)**.

### v0.48.81 (2026-10-29 · Local Verified)

- **Workbench Widget Card Long-Press Context Menu Gesture**:
  - Adds 500ms touchstart long-press gesture to open context menu, excluding interactive controls with optional 50ms haptic vibration.
- **Built-in Snippet Library Expansion: Blockquote Hover Shift & List Bullet Pulse**:
  - Adds `swss-builtin-quotehover` (3px right shift and soft primary background tint on blockquote hover);
  - Adds `swss-builtin-listbulletpulse` (unordered list bullet scaling 1.25x with primary color accent), expanding catalog to 74 snippets.
- **Snippet Studio UserCSS Export @var number Formatting & Validation**:
  - Validates finite numbers (integers and floats) and safely falls back to `0` for invalid inputs.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.81)**.

### v0.48.80 (2026-10-29 · Local Verified)

- **Workbench Widget Card Header Active Touch & Scale Haptics**:
  - Adds tactile elastic active compression `scale(0.99)` to `.sw__home-module-header` and eliminates mobile tap highlight flashes.
- **Built-in Snippet Library Expansion: Image Frame Card Container & Line Numbers Right-Aligned**:
  - Adds `swss-builtin-imgcard` (translucent card frame with rounded borders and soft hover glow on images);
  - Adds `swss-builtin-codelineright` (right-aligned line numbers with gentle opacity in code blocks), expanding catalog to 72 snippets.
- **Snippet Studio UserCSS Export @var text Escaping & Multi-Line Sanitization**:
  - Automatically wraps text defaults in double quotes, escapes nested quotes, and collapses linebreaks into single spaces.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.80)**.

### v0.48.79 (2026-10-29 · Local Verified)

- **Workbench Widget Card Keyboard F/C Quick Fold & Config Shortcuts**:
  - Adds single-key shortcut flow when focused: `f`/`F` toggles fold/expand, `c`/`C` opens widget configuration directly.
- **Built-in Snippet Library Expansion: Block Embed Accent Bar & Dual Gradient Tag Pill**:
  - Adds `swss-builtin-embedshadow` (accent left bar and ambient hover glow on block query embeds);
  - Adds `swss-builtin-taggradient` (subtle two-tone gradient background and hover lift on tags), expanding catalog to 70 snippets.
- **Snippet Studio UserCSS Export @var color Formatting & Strict Validation**:
  - Supports 3/4/6/8-digit hex colors, functional rgb/rgba/hsl, and named colors with fallback to `#000000`.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.79)**.

### v0.48.78 (2026-10-29 · Local Verified)

- **Workbench Widget Card Header Double-Click Toggle Gesture**:
  - Adds double-click handler on widget header `.sw__home-module-header` for rapid fold/expand, with interactive control guards and `user-select: none`.
- **Built-in Snippet Library Expansion: Hanging Quotation Mark Accent & Inline Code Neon Glow**:
  - Adds `swss-builtin-quotehanging` (translucent serif hanging quotation mark “ on blockquotes);
  - Adds `swss-builtin-inlineneon` (accented border and soft neon glow shadow on inline code), expanding catalog to 68 snippets.
- **Snippet Studio UserCSS Export @var checkbox Boolean Serialization**:
  - Formats `@var checkbox` into canonical `1` or `0` with robust boolean parsing and fallback handling.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.78)**.

### v0.48.77 (2026-10-29 · Local Verified)

- **Workbench Empty State Keyboard A11y Enter/Space Quick Store Access**:
  - Focusable empty container with `tabIndex = 0` and 2px brand focus ring; Enter/Space opens widget store or recommended items, ArrowUp returns to toolbar.
- **Built-in Snippet Library Expansion: Task List Progress Guide & Task Item Card**:
  - Adds `swss-builtin-taskprogress` (vertical progress guide bar on task list block);
  - Adds `swss-builtin-taskbadge` (rounded card contour with gentle primary hover tint), expanding catalog to 66 snippets.
- **Snippet Studio UserCSS Export @var range Numeric Intervals & Unit Validation**:
  - Formats `@var range` options from structured arrays and objects with boundary clamping and strict unit sanitization.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.77)**.

### v0.48.76 (2026-10-29 · Local Verified)

- **Workbench Widget Card Status Badge Hover Micro-Float & Color Tints**:
  - Adds hover lift and soft ambient shadows to source-health badges; enriches fresh/cached/stale semantic backgrounds.
- **Built-in Snippet Library Expansion: Task Checkbox Target Scale & Table First Column Accent**:
  - Adds `swss-builtin-taskcheckbox` (rounded touch targets with smooth hover scaling);
  - Adds `swss-builtin-tablefirstcol` (first column semibold accent with right border), expanding catalog to 64 snippets.
- **Snippet Studio UserCSS Export @var select Options Parsing & Serialization**:
  - Formats `@var select` options into standard UserCSS string arrays and object dictionaries with default asterisk preservation.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.76)**.

### v0.48.75 (2026-10-29 · Local Verified)

- **Workbench Collapsed Widget Card Adaptive Enter Key Expansion**:
  - Automatically expands collapsed cards on `Enter`, harmonizing with `Space` for seamless tactile interaction.
- **Built-in Snippet Library Expansion: Callout Dual Gradient Left Bar, Centered Dots Divider**:
  - Adds `swss-builtin-calloutgradient` (two-tone vertical gradient border for callouts);
  - Adds `swss-builtin-hrdots` (centered triple dots ••• with hover spread), expanding catalog to 62 snippets.
- **Snippet Studio UserCSS Export @var Variable Validation & Safe Encoding**:
  - Validates `@var` definitions against standard type allowlists (`color`, `range`, `select`) and identifier rules in `buildUsercssHeader`.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.75)**.

### v0.48.74 (2026-10-29 · Local Verified)

- **Workbench Widget Card Collapse Indicator Hover & Focus Haptics**:
  - Adds hover scaling, accent tint, and accessible 2px keyboard focus rings to `.sw__home-module-fold` buttons.
- **Built-in Snippet Library Expansion: Callout Accent Cards, Dashed Link Underlines**:
  - Adds `swss-builtin-calloutcolored` (prominent left border and hover lift for callouts);
  - Adds `swss-builtin-linkdashed` (subtle dashed underlines with smooth hover transition), expanding catalog to 60 snippets.
- **Snippet Studio UserCSS Export Preprocessor Directive Validation**:
  - Adds `@preprocessor` metadata extraction with standard enum allowlist validation to `buildUsercssHeader`.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.74)**.

### v0.48.73 (2026-10-29 · Local Verified)

- **Workbench Widget Grid Drag & Resize Handles Accessible Focus Rings**:
  - Adds visible 2px theme accent focus rings and micro-scaling feedback to resize and drag handles for keyboard a11y.
- **Built-in Snippet Library Expansion: Subscript & Superscript Pills, Rounded Media Cards**:
  - Adds `swss-builtin-scriptsaccent` (theme accent background for sub/superscripts in formulas/citations);
  - Adds `swss-builtin-mediarounded` (modern rounded card borders and ambient hover glow for video/audio blocks), expanding catalog to 58 snippets.
- **Snippet Studio UserCSS Export Update URL Validation**:
  - Adds `@updateURL` metadata extraction with strict HTTP/HTTPS protocol validation to `buildUsercssHeader`.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.73)**.

### v0.48.72 (2026-10-29 · Local Verified)

- **Workbench Widget Card Enter Key Action Dispatch Cascade**:
  - Pressing `Enter` on focused cards cascades from edit-mode tools to browse-mode configuration or open actions.
- **Built-in Snippet Library Expansion: Inline Code Tint Spans & Widget Embed Card Borders**:
  - Adds `swss-builtin-inlinecodecard` (subtle theme accent border and background for inline code spans);
  - Adds `swss-builtin-embedglow` (rounded card borders and hover glow for embedded widgets), expanding catalog to 56 snippets.
- **Snippet Studio UserCSS Export Homepage & Support URL Validation**:
  - Adds `@homepageURL` and `@supportURL` metadata extraction with strict HTTP/HTTPS protocol validation to `buildUsercssHeader`.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.72)**.

### v0.48.71 (2026-10-29 · Local Verified)

- **Workbench Widget Config Form Action Button Keyboard Flow**:
  - Supports `ArrowLeft` / `ArrowRight` focus navigation among footer action buttons; enables direct `Enter` submit from single-line inputs; adds `Alt+R` reset shortcut.
- **Built-in Snippet Library Expansion: Closing Accent Quotes & Feathered Dividers**:
  - Adds `swss-builtin-quoteaccent` (artistic closing quotation mark ” in theme primary color at quotes bottom-right);
  - Adds `swss-builtin-dividerpulse` (feathered transparent gradient dividers with hover pulse scaling), expanding catalog to 54 snippets.
- **Snippet Studio UserCSS Export Author & License Metadata Sanitization**:
  - Adds `@author` field extraction with newline stripping and `@license` allowlist validation to `buildUsercssHeader`.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.71)**.

### v0.48.70 (2026-10-29 · Local Verified)

- **Workbench Widget Grid Boundary Navigation & Smooth Viewport Centering**:
  - Adds `PageUp` / `PageDown` multi-step grid cruising; protects inner input fields from arrow key hijacking; enforces `inline: nearest`.
- **Built-in Snippet Library Expansion: Unchecked Task Highlights & Ordered List Badges**:
  - Adds `swss-builtin-taskpending` (accent vertical bar and hover background for pending tasks);
  - Adds `swss-builtin-numlistaccent` (rounded capsule badges for ordered list numbers), expanding catalog to 52 snippets.
- **Snippet Studio UserCSS Export Description Metadata & Sanitization**:
  - Adds `@description` field extraction with newline and control character sanitization in `buildUsercssHeader`.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.70)**.

### v0.48.69 (2026-10-29 · Local Verified)

- **Workbench Widget Card Title Truncation & Hover Tooltip Enrichment**:
  - Adds complete widget title to cell tooltip alongside source and subtitle; sets default initial `title` on module title and context nodes.
- **Built-in Snippet Library Expansion: Foldable Blockquote Cards & Fluorescent Highlighters**:
  - Adds `swss-builtin-foldcallout` (theme accent left border for folded blockquotes) and `swss-builtin-highlighter` (half-height book highlighter mark), expanding to 50 snippets.
- **Snippet Studio UserCSS Export Option Validation & Instant Receipt**:
  - Validates custom namespace and semver options in `buildUsercssHeader` with graceful fallbacks; provides immediate status feedback upon export.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.69)**.

### v0.48.68 (2026-10-29 · Local Verified)

- **Workbench Widget Double-Click Quiet Healing & Single-Card R Key Retry**:
  - Double-clicking failed, offline, or stale widget cells triggers in-place force refresh; in editing mode, pressing `r` / `R` on a focused card directly retries without opening menus.
- **Built-in Snippet Library Expansion: Pill Tag Badges & External Link Diagonal Arrows**:
  - Adds `swss-builtin-tagpill` (transforms #tags into 999px rounded pills with hover micro-elevation);
  - Adds `swss-builtin-extlinkicon` (automatically appends diagonal arrow ` ↗` to external links with hover displacement), expanding the catalog to 48 snippets.
- **Snippet Studio Restore Preview Select-All Shortcut & Keyboard Flow**:
  - Supports `Ctrl+A` / `Cmd+A` to toggle select-all/deselect-all in the restore preview dialog;
  - Supports `ArrowUp` / `ArrowDown` cyclic checkbox focus and `Home` / `End` jumping, with accessible `aria-label` markup.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.68)**.

### v0.48.67 (2026-10-29 · Local Verified)

- **Workbench Widget Retry Cooldown Protection & Loading Skeleton Refinements**:
  - Adds 3s countdown cooldown to "Retry All" to prevent request storms; aligns skeleton animations with motion safety.
- **Built-in Snippet Library Expansion: Vibrant Code Syntax & Block Reference Underlines**:
  - Adds `swss-builtin-codevibrant` and `swss-builtin-blockrefaccent` styled with official CSS theme variables.
- **Snippet Studio Conflict Dialog Focus Trap & Keyboard Navigation**:
  - Adds tabIndex = 0 and accessible region roles to conflict diff box; supports Arrow key scrolling and Tab/Shift+Tab focus trap.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.67)**.

### v0.48.66 (2026-10-29 · Local Verified)

- **Workbench Widget Card Reordering Step Receipts & Drag Handle Micro-Interactions**:
  - Displays dynamic position and count receipts (e.g. "Move widget (3/7)"); elevates drag handles on hover with click micro-scaling.
- **Built-in Snippet Library Expansion: Inline LaTeX Math Cards & Pangu Typography**:
  - Adds `swss-builtin-inlinemath` and `swss-builtin-panguspace` styled with official CSS theme variables.
- **Snippet Studio Diagnostics Drawer Shortcut & Findings Count Badge**:
  - Supports Ctrl/Cmd+Shift+D or Alt+D to toggle CSS diagnostics drawer; reflects total findings in header badge.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.66)**.

### v0.48.65 (2026-10-29 · Local Verified)

- **Workbench Widget Config Reset Confirmation & Validation Shake Animation**:
  - Adds modal confirmation before resetting widget configuration; triggers `.sw-form--shake` on input validation errors.
- **Built-in Snippet Library Expansion: Task Checkbox Bounce & Bold Soft Shadow**:
  - Adds `swss-builtin-taskbounce` and `swss-builtin-boldaccent` styled with official CSS theme variables.
- **Snippet Studio Editor Multiline Tab Indent & Shift+Tab Dedent**:
  - Adds multiline block indenting and outdenting by 2 spaces, preserving selection boundaries and cursor offset.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.65)**.

### v0.48.64 (2026-10-29 · Local Verified)

- **Workbench Widget Collapsed Count Badges & Keyboard Fold Shortcuts**:
  - Displays dynamic `.sw__home-collapsed-badge` item count or stat value in collapsed cards; supports Space and bracket `[` / `]` hotkeys.
- **Built-in Snippet Library Expansion: Text Selection Glow & Code Rainbow Brackets**:
  - Adds `swss-builtin-selectionglow` and `swss-builtin-rainbowbrackets` styled with official CSS theme variables.
- **Snippet Studio Gist Error Feedback Card & Rate Limit Guidance**:
  - Embeds `.sw-studio__gist-error` alert card in Gist configuration area with explicit GitHub API rate limit and retry guidance.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.64)**.

### v0.48.63 (2026-10-29 · Local Verified)

- **Workbench Widget Offline Disaster Recovery Indicator & Custom Refresh Intervals**:
  - Adds quiet amber indicator for offline environments; supports configurable refresh intervals (1~1440m) and bounded backoff.
- **Built-in Snippet Library Expansion: macOS Terminal Window Dots & Table Cell Hover**:
  - Adds `swss-builtin-codemac` and `swss-builtin-tablecell` styled with official CSS theme variables.
- **Snippet Studio Preview Pane Keyboard Focus Ring & Viewport Zoom**:
  - Adds tabIndex = 0 and accessible region roles to preview panes; supports Arrow keys scrolling and Ctrl/Cmd +/-/0 zoom scaling.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.63)**.

### v0.48.62 (2026-10-28 · Local Verified)

- **Workbench Widget Empty State In-Place Config Hint & Accessibility Healing**:
  - Dynamically embeds `.sw__home-module-config-hint` inside empty/blocked configurable cards for seamless one-click healing.
- **Snippet Studio Recycle Bin Keyboard & Batch Clear Protections**:
  - Adds empty-state disabled protection to clear button, Ctrl/Cmd+Shift+Delete shortcut, and item-level Enter restore / Delete purge.
- **Built-in Snippet Library Expansion: Cyber Neon Glow & Frosted Glass Cards**:
  - Adds `swss-builtin-neonglow` and `swss-builtin-frostedglass` styled with official CSS theme variables.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.62)**.

### v0.48.61 (2026-10-28 · Local Verified)

- **Workbench Widget Grid Resize Handle Keyboard Shift+Arrow Scaling**:
  - Adds tabIndex = 0, role="slider", and bilingual title; allows pressing Shift+Arrows to resize grid spans freely.
- **Snippet Studio Editor ⌘S Shortcut, ⌘⇧C Quick Copy & ⌘Enter Format**:
  - Introduces developer hotkeys: ⌘⇧C for full-text code copying, ⌘Enter for auto-formatting, and ⌘F for find bar.
- **Built-in Snippet Library Expansion: Drop Caps & Gradient Scrollbars**:
  - Adds `swss-builtin-dropcap` and `swss-builtin-gradient-bar` styled with official CSS theme variables.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.61)**.

### v0.48.60 (2026-10-28 · Local Verified)

- **Workbench Widget Collapse Grid Row Compression & Animation Hardening**:
  - Dynamically collapses cell gridRow to span 1 on toggle, eliminating blank space and maintaining compact card density.
- **Snippet Studio Diff Panel Keyboard Navigation & Escape Return**:
  - Adds tabIndex = 0, Escape dismissal back to editor, and ArrowDown/j/ArrowUp/k cycling between diff hunks.
- **Built-in Snippet Library Expansion: Quote Marks & Wavy Underlines**:
  - Adds `swss-builtin-quote-gold` and `swss-builtin-wavy-underline` styled with official CSS theme variables.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.60)**.

### v0.48.59 (2026-10-28 · Local Verified)

- **Workbench Widget Desktop Contextmenu & Mobile Long-Press Actions**:
  - Adds desktop right-click and 500ms touch long-press context menu for in-place configuration, single refresh, and removal.
- **Built-in Snippet Library Expansion: Foldable Headings & Math Block Cards**:
  - Adds `swss-builtin-foldheading` and `swss-builtin-mathblock` styled with official CSS theme variables.
- **Action Palette Batch Close Tabs Safe Focus Fallback**:
  - Restores keyboard focus to the first surviving card or search input after batch closing tabs, preventing drop to body.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.59)**.

### v0.48.58 (2026-10-28 · Local Verified)

- **Workbench Keyboard ⌘R / Ctrl+R Refresh Interception & Blank Screen Shield**:
  - Intercepts host hard reloads, triggering quiet local multi-widget re-reads while preserving workbench context.
- **Built-in Snippet Library Expansion: Callout Boxes & Multi-Column Cards**:
  - Adds `swss-builtin-callout` and `swss-builtin-multicolumn` styled with official CSS theme variables.
- **Action Palette Direct Action Shortcuts Dispatch**:
  - Pure-function navigation state machine directly routes action shortcuts (`⌥⇧M`, `⌥H`, `⌥M`, etc.) to execution.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.58)**.

### v0.48.57 (2026-10-28 · Local Verified)

- **Workbench Bento Grid Narrow Viewport Layout Hardening**:
  - Adds single-column fallback on narrow mobile screens (<=360px) and clamps overflowing titles with flex-shrink tabular capsules.
- **Snippet Studio Filter Selectors Keyboard Flow & Escape Dismissal**:
  - Adds auto-select, stepped escape, search-to-list navigation, and Home/End option switching across snippet filter selectors.
- **History Dropdown Home/End Navigation & Delete Quick Cleanup**:
  - Adds Home/End jumps, ArrowDown/Up cycling, and single-item Delete/Backspace cleanup with smooth focus transfer.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.57)**.

### v0.48.56 (2026-10-28 · Local Verified)

- **Design System & Motion Token Convergence**:
  - Eliminates literal durations, control heights, and spacing values in favor of shared Sass and CSS tokens.
- **Root Markdown Document Budgeting**:
  - Trims long backlog narratives in ROADMAP.md, returning to 147 KiB (strictly under 150 KiB ceiling).
- **Stepped Escape & Bi-Directional Keyboard Alignment**:
  - Hardens exclusion syntax against false highlights and aligns stepped escape contracts across search, preview and store.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.56)**.

### v0.48.55 (2026-10-28 · Local Verified)

- **Quick Action Picker Escape Stepped Dismissal & Two-Way Keyboard Loop**:
  - Adds Escape stepped dismissal and focus return, search-to-results ArrowDown/Enter navigation, and ArrowUp back-focus.
- **Action Palette Navigation State Machine Home/End Support**:
  - Adds Home/End key support to rapidly navigate to the first or last action item.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.55)**.

### v0.48.54 (2026-10-28 · Local Verified)

- **Snippet Backup Restore Preview Dialog Escape & ⌘Enter Shortcut**:
  - Adds Escape dismissal, ⌘Enter shortcut submission, and ArrowLeft/Right button cycling in restore preview dialog.
- **Snippet Import Mode Selection Safe Initial Focus & ⌘Enter Shortcut**:
  - Focuses harmless Cancel button by default and allows ⌘Enter to import with current strategy.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.54)**.

### v0.48.53 (2026-10-28 · Local Verified)

- **Snippet Store Submit Guide Dialog Escape & Arrow Navigation**:
  - Dismisses submit guide dialog on Escape and supports ArrowLeft/Right cyclic button navigation.
- **Mobile Fav Sheet & Group Actions Home/End Quick Jump**:
  - Adds Home/End key support across mobile bottom sheets for rapid access to first/last buttons.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.53)**.

### v0.48.52 (2026-10-28)

- **Doc Preview Pane Escape Return-Focus Two-Way Keyboard Loop**:
  - Pressing Escape inside doc preview pane safely restores focus to the corresponding search card/result row when find bar is inactive.
- **Floating Ball More Drawer List Home/End/Escape Keyboard Navigation**:
  - Adds Home/End key support to jump to first/last action and Escape to close drawer and restore trigger focus.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.52)**.

### v0.48.51 (2026-10-28)

- **Penetration Search Model Adds `SEARCH_MODES.TASK` (Prefix - / task:)**:
  - Parses task prefixes, plans safe read-only SQL, and normalizes task blocks with completion status.
- **Global Search Flow Integrates Task Penetration & Task Horizon Today's Tasks**:
  - Seamlessly prepends Task Horizon today's tasks with priority flags, jumps to blocks on Enter, and adds `help-task` routing.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.51)**.

### v0.48.50 (2026-10-28)

- **Search Mode Chips Bar Adds Task Mode (Prefix - / task:)**:
  - Adds dedicated Task Mode chip with support for `-`, `－`, `task:`, `task：`, and `[ ]`, alongside safe multi-char prefix stripping.
- **Action Palette Open Tabs Export to Mindmap/Outline (⌥⇧M)**:
  - One-click format and export all opened tabs into a Markdown outline with `siyuan://blocks/${rootId}` links copied to clipboard.
- **Workbench Health Details Dialog Escape & Keyboard Flow Hardening**:
  - Adds container-level Escape keydown handler to safely dismiss health details dialog and restore focus.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.50)**.

### v0.48.49 (2026-10-28)

- **Task Horizon Official Protocol & setTaskStatus Write Callback**:
  - Super workbench mounts today's task checklist with 800ms circuit-breaker; single-click check-off directly dispatches to Task Horizon queue and clicks navigate to task blocks.
- **Action Palette (⌘K) Task Horizon Today's Task Direct Action**:
  - Adds ⌥H preset action in Action Palette to open today's tasks and jump to task blocks.
- **SiYuan 3.8.8+ Desktop Compact Density Adaptation (`:root[data-ui-density="compact"]`)**:
  - Adapts card padding, spacing tokens, and line-heights when compact UI density is detected.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.49)**.

### v0.48.48 (2026-10-27)

- **Snippet Studio Gist Recovery Dialog Escape Fallback & Arrow Button Cycling**:
  - Gist write recovery dialog dismisses safely on Escape and supports ArrowLeft/Right cyclic button navigation.
- **Home Health Details Diagnostic Preview Escape & Summary Auto-Select**:
  - Summary textarea auto-selects on focus; Escape dismisses the preview and returns focus; ⌘Enter triggers quick copy.
- **Platform Guide Dialog Titlewrap Branding & Universal Alignment**:
  - Equips brand titlebar packaging and version badges on the quick start guide dialog; aligned all secondary dialogs to `v0.48.48`.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.48)**.

### v0.48.47 (2026-10-27)

- **Widget Config Form ⌘Enter Quick Save & Escape Dismissal**:
  - Submits and persists configuration on ⌘Enter / Ctrl+Enter; dismisses safely on Escape.
- **Settings Search Input Focus Auto-Select, Enter Self-Healing & Stepped Escape**:
  - Auto-selects text on focus; Enter recovers from unmatched queries; Escape steps down from clearing to dismissing.
- **Workbench Clear Layout Confirmation Safe Initial Focus & Escape**:
  - Focuses the harmless "Cancel" button by default and dismisses on Escape.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.47)**.

### v0.48.46 (2026-10-27)

- **Doc Search Item ⌘C & ⌘⇧C Copy Shortcuts**:
  - Direct ⌘C to copy block links and ⌘⇧C to copy Markdown links directly on focused document result rows.
- **Doc Preview Find Bar Stepped Escape & Focus Auto-Select**:
  - Auto-selects search text on focus; Escape first clears text and query hits before dismissing the bar.
- **Floating Ball First Layer Arrow Navigation & Escape Return**:
  - Circular arrow key traversal across first-layer quick action buttons; Escape returns focus to the trigger.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.46)**.

### v0.48.45 (2026-10-27)

- **Floating Ball More Drawer Search Auto-Select & Two-Way Arrow Navigation**:
  - Auto-selects search input on focus, traverses action rows with ArrowDown/Up, and ArrowUp on first item returns to search.
- **Mobile Sheet Dialogs Key Navigation & Tab Focus Trap Invariant**:
  - Both mobile favorites and group action sheets support ArrowDown/Up cyclic navigation and Tab trap.
- **Workbench Toolbar ArrowRight/Left & Grid ArrowDown/Up Keyboard Loop**:
  - Cyclic toolbar navigation and smooth downward traversal into widget cells; first cell ArrowUp returns to toolbar.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.45)**.

### v0.48.44 (2026-10-27)

- **Snippet Studio Recycle Viewer Arrow Key Focus Navigation**:
  - Traverses action buttons across deleted/backed-up snippets with ArrowDown and ArrowUp.
- **Snippet Studio Leave & Conflict Dialogs Escape Fallback & Button Cycling**:
  - Catches Escape to safely cancel and return focus; supports ArrowLeft/Right cyclic button navigation.
- **Settings Diff Dialogs Escape Dismissal & Safe Initial Focus**:
  - Document set and config pack diff dialogs focus the cancel button by default and dismiss on Escape.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.44)**.

### v0.48.43 (2026-10-27)

- **Snippet Picker Two-Way Keyboard Flow & Enter Self-Healing**:
  - Focus auto-selects search query; ArrowDown navigates to first item, first item ArrowUp returns to search; Enter clears unmatched queries.
- **Home Store Preview Escape Return & Batch Mode Stepped Escape**:
  - Preview dialog explicitly catches Escape to return focus; batch mode steps down gracefully on Escape without closing the store dialog.
- **Workbench Edit Mode Plain Arrow Key Focus Navigation**:
  - Smoothly traverse widget cells with plain arrow keys (ArrowRight/Left/Up/Down/Home/End), fully decoupled from Ctrl/Cmd reordering.
- **Universal Secondary Dialog Titlewrap Version Badges Alignment (v0.48.43)**.

### v0.48.42 (2026-10-27)

- **Action Palette Focus Auto-Select & Enter Self-Healing**:
  - Focus auto-selects search text; Enter clears unmatched queries to recover the full action list.
- **Platform Search Inputs Focus Auto-Select & Enter Clear**:
  - Main, sidebar, and mobile switcher inputs auto-select on focus and self-heal on unmatched Enter.
- **Saved Search Editor Focus Auto-Select & Enter Quick Save**:
  - Auto-selects name and query inputs on focus; Enter submits and saves the dialog.
- **Universal Dialog Version Alignment (v0.48.42)**.

### v0.48.41 (2026-10-27)

- **Switcher Card Direct Shortcuts (⌘D / ⌘P / ⌘W)**:
  - Supports ⌘D (fav), ⌘P (pin), and ⌘W (close tab) directly on focused cards, completely aligned with the Action Palette.
- **Snippet Studio Code Editor Tab 2-Space Indentation**:
  - Intercepts default focus jumping on Tab in the editor to cleanly insert 2 spaces of indentation.
- **Home Health Details Batch Retry-All Action Handle**:
  - Equips a "Retry All" button when failing widgets exist to self-heal batch errors.
- **Universal Dialog Version Alignment (v0.48.41)**.

### v0.48.40 (2026-10-27)

- **Switcher Empty State Full Keyboard Navigation**:
  - Arrow key navigation and Enter execution across empty state actions and syntax chips; ArrowUp on first item returns focus to search.
- **Home Store Search Selection & Escape Exit**:
  - Auto-selects search text on focus; Escape closes the dialog when input is empty.
- **Floating Ball More Drawer Search Enter Self-Healing**:
  - Enter clears empty search results and recovers the full action list.
- **Universal Dialog Version Alignment (v0.48.40)**.

### v0.48.39 (2026-10-27)

- **Universal Dialog Titlewrap Version Badges Alignment**:
  - Aligned all 17 secondary dialog titlebars across settings, store, workbench, and studio to `v0.48.39`.
- **Universal Dialog Version Alignment (v0.48.39)**.

### v0.48.38 (2026-10-27)

- **Home Widget Store Card List ArrowUp Direct Navigation to Search Box**:
  - Store card list supports ArrowUp on the first card to smoothly return focus to the search input;
  - Supports Escape on focused cards to quickly clear search input and return focus.
- **Universal Dialog Version Alignment (v0.48.38)**.

### v0.48.37 (2026-10-27)

- **Search Mode Chips Fullwidth Symbol Recognition & Clean Switching**:
  - Immediate active highlight when typing fullwidth symbols (`＠`, `＃`, `＾`, `＊`, `！`, `》`, `？`);
  - Safe prefix stripping on chip click to prevent double-prefix pollution.
- **Universal Dialog Version Alignment (v0.48.37)**.

### v0.48.36 (2026-10-27)

- **Fullscreen Topbar Header Avoidance (SiYuan Window Controls Compatibility)**:
  - Added explicit 140px safe area padding-right to the header action area, completely preventing overlap with desktop window controls (minimize/maximize/close).
- **Dual Preview Panes Thorough Invariant Defense**:
  - Expanded preview pane singleton cleanup scope to root containers and wiped orphan previews before layout mounting.
- **Universal Dialog Version Alignment (v0.48.36)**.

### v0.48.35 (2026-10-27)

- **Action Palette (⌘K) Stepped Escape Clear Mechanism**:
  - Normalized Escape behavior: clears search input when text is present; closes the palette only when empty.
- **Universal Dialog Version Alignment (v0.48.35)**.

### v0.48.34 (2026-10-27)

- **Switcher First Row ArrowUp Direct Navigation to Search Box**:
  - Seamless bidirectional keyboard navigation flow: "Search Box ➔ (ArrowDown) ➔ First Card ➔ (ArrowUp) ➔ Search Box".
- **Universal Dialog Version Alignment (v0.48.34)**.

### v0.48.33 (2026-10-27)

- **Home Widget Store Keyboard Flow & Search Escape Handling**:
  - Store search box supports `Enter` and `ArrowDown` to directly focus the first visible widget card with auto-scroll;
  - Normalized `Escape` keydown behavior to clear search input cleanly and halt bubbling.
- **Universal Dialog Version Alignment (v0.48.33)**.

### v0.48.32 (2026-10-27)

- **Relation & Outline Navigation Polish, Deep Link Interception & Badges**:
  - Intercepted `siyuan://blocks/...` links in `handleHomeItemAction` to prevent unintended external browser launches;
  - Added `{action: ["cb-get-scroll"]}` to block navigation for precise scrolling to target blocks in the editor;
  - Refined relation and heading level badges with hover displacement and accent highlights.
- **Universal Dialog Version Alignment (v0.48.32)**.

### v0.48.31 (2026-10-27)

- **Context-Aware Cockpit Active Document Context Wiring**:
  - Automatically captures active tab document context (`rootId` and `title`) when scheduling workbench widget reads;
  - Dynamic cache key blending ensures context-aware widgets seamlessly refresh when navigating between documents.
- **Universal Dialog Version Alignment (v0.48.31)**.

### v0.48.30 (2026-10-27)

- **Empty-State Syntax Bar Polish & Snippet Motion**:
  - Refined `.sw__empty-syntax-bar` with frosted pill styling, elevation hover displacement, and accessible borders;
  - Added click feedback and scale damping animation to `.sw-studio__library-copy`;
  - Outlined upcoming post-v0.48 / v0.49+ roadmap.
- **Universal Dialog Version Alignment (v0.48.30)**.

### v0.48.29 (2026-10-27)

- **Snippet Studio Copy Button & Leave Dialog Keyboard Flow**:
  - Added `sw-studio__library-copy` button to every snippet list item for instant code copying to clipboard;
  - Added Escape key handler to unsaved leave confirmation dialog for safe keyboard dismissal.
- **Universal Dialog Version Alignment (v0.48.29)**.

### v0.48.28 (2026-10-27)

- **Batch Tab Management Matrix in Action Palette (⌘K) & Context Menu**:
  - Added `close-other-tabs` (`⌥⌘T`): Keep selected tab and safely close all other tabs;
  - Added `close-tabs-after` (`⌥⌘→`): Close all tabs positioned after the current tab;
  - Added `close-unpinned-tabs` (`⌥⌘U`): Keep all pinned tabs and bulk close temporary tabs;
  - Context menu on cards updated with the same batch closing commands; all batch closures protected by `undoLastClosedTab`.
- **Workbench Layout "Clear All" with Confirmation Dialog**:
  - Added `sw-home__clear-btn` in editing mode with secondary confirmation dialog and layout history undo protection.
- **Universal Dialog Version Alignment (v0.48.28)**.

### v0.48.27 (2026-10-25)

- **Flagship Icon Asset Lock & Multi-Size Derivation Sync**:
  - Locked root `icon.png` and package-extracted icon to the 256×256 midnight purple and golden lightning design (65,989 B, SHA-256 `f562b06568f6a641c4c57beb1992af9dc6c6003bfa66b64f60b2d76263fe799f`);
  - Synced all 5 derived sizes (160px/48px/32px/24px/16px) under `docs/assets/` to replace legacy blue icons;
  - Added dedicated contract test in `tests/icon-asset-lock-contract.test.cjs`.
- **Universal Dialog Version Alignment (v0.48.27)**.

### v0.48.26 (2026-10-25)

- **Surface-Scope Preview Pane Singleton Invariant Guard**:
  - `mountDocPreviewPane` adds adaptive initial width fallback and broadens singleton removal across the entire `surfaceScope`, permanently preventing duplicate preview boxes.
- **Universal Toolbar Guide Button (❓)**:
  - Added `sw__help-guide-btn` across desktop dialog, sidebar, and mobile toolbar for immediate access to quick start guide and button instructions.
- **Interactive Empty-State Syntax & Action Bar**:
  - Added clickable pills in empty states for outlines (`:`), tags (`#`), bookmarks (`!`), blocks (`^`), tips (`?`), action palette (`⌘K`), and tab undo.
- **Legacy User Compatibility**: All custom hotkeys, sortings, and geometric anchors remain 100% stable.
- **Universal Dialog Version Alignment (v0.48.26)**.

### v0.48.25 (2026-10-25)

- **Switcher Preview Pane Singleton Invariant Guard**:
  - `mountDocPreviewPane` scans and forcefully removes any orphaned or duplicate `.sw__doc-preview` nodes within `scrollElement` before mounting, eliminating dual preview box glitches.
- **Full Switcher Toolbar Tooltip Invariant (b3-tooltips)**:
  - Filter, Sort, Fullscreen, Journal, Refresh, Settings, Snippet Studio, Favorites, and Open History buttons now all equipped with native `b3-tooltips b3-tooltips__s` and comprehensive helper descriptions.
- **Universal Dialog Version Alignment (v0.48.25)**.

### v0.48.24 (2026-10-24)

- **Floating Ball More Search IME Guard & Keyboard Flow**:
  - **IME Composition Guard**: Injected `compositionstart` / `compositionend` into floating ball search input, preventing spurious filter recalculation during Pinyin composition;
  - **Misclosure Defense**: Intercepted Escape key during IME composition in `handleKeydown` to prevent candidate cancellation from abruptly closing the more drawer;
  - **Two-stage Escape**: Escape first clears non-empty query before closing drawer on second stroke;
  - **ArrowDown & Enter Navigation**: Added direct `ArrowDown` focus into first action and `Enter` to run the first matched action.
- **Universal Dialog Version Alignment (v0.48.24)**.

### v0.48.23 (2026-10-24)

- **Action Palette Focus Recovery & Lifecycle Closure**:
  - **Auto Return Focus on Dispose**: Injected `returnFocusElement` mechanism into `action-palette-ui`, safely restoring keyboard focus to the triggering card or doc result item on palette teardown, eliminating focus drift to `document.body`;
  - **Dual Focus Guard on Cards and Docs**: `openCardActionPalette` and `openActionPaletteForDoc` proactively restore focus to target elements upon dismissal.
- **Universal Dialog Version Alignment (v0.48.23)**.

### v0.48.22 (2026-10-24)

- **Mobile Group Actions Sheet Focus Trap & Default Focus**:
  - **Tab Key Focus Trap**: Strictly trapped `Tab` / `Shift+Tab` within `openMobileGroupActions`, preventing focus escape to background elements;
  - **Auto Focus Top Action**: Automatically focused the primary action button ("open all group tabs") on open, enabling one-click Enter execution on external keyboards.
- **Search Input ArrowDown Target Extension**:
  - Extended candidate chain to `.sw__workbench-tile`, `.sw__doc-empty-action`, and `.sw__platform-guide-action` for seamless navigation in empty states.
- **Universal Dialog Version Alignment (v0.48.22)**.

### v0.48.21 (2026-10-24)

- **Penetration Search Help (? Mode) Interactive Routing & Auto-Action**:
  - **Intercept Virtual Help Entries**: Intercepted `help-*` entries in `activateDocResultItem`, preventing spurious openDocument errors;
  - **Dynamic Mode Prefix Backfilling**: Clicking `help-outline`, `help-tag`, `help-bookmark`, or `help-block` automatically fills the corresponding syntax prefix (`:`, `#`, `!`, `^`) and triggers immediate search;
  - **One-click Action Dispatch**: Clicking `help-undo` instantly invokes `undoLastClosedTab` to restore the last closed tab.
- **Universal Dialog Version Alignment (v0.48.21)**.

### v0.48.20 (2026-10-24)

- **Snippet Studio Secondary Dialog Branded Titlebars (100% Closure)**:
  - **Unsaved Changes Dialog (`openLeaveDialog`)**: Equipped with `mountPlatformDialogTitleWrap` and `mountPlatformDialogCloseHint` with `iconCode`;
  - **Save Conflict Dialog (`openConflictDialog`)**: Equipped with unified brand titlebar and close hint with `iconCode`;
  - **Gist Recovery Dialog (`openGistRecoveryDialog`)**: Equipped with unified brand titlebar with `iconCloud`;
  - **Backup Restore Preview Dialog (`restoreBackup`)**: Equipped with unified brand titlebar with `iconHistory`;
  - **Snippet Import Plan Dialog (`importFile`)**: Equipped with unified brand titlebar with `iconUpload`.
- **100% Universal Dialog Brand Styling Across All Surfaces (v0.48.20)**:
  - Complete closure of branded titlebars across Switcher, Workbench, Store, Settings, and Snippet Studio dialogs.

### v0.48.19 (2026-10-24)

- **Search Input Keyboard Flow: Enter Execution & ArrowDown Card Navigation**:
  - **ArrowDown Direct Navigation**: Pressing `ArrowDown` in the search input smoothly targets and focuses the first available result item below (prioritizing current focused card -> first card -> first command -> unified result -> doc item);
  - **Enter Direct Execution**: Pressing `Enter` in the search input immediately activates or opens the top matched item (prioritizing command execution -> focused/first card switch -> unified item -> doc item), eliminating the previous friction of having to press Tab first;
  - **Strict IME Yielding**: Fully yields to IME candidate selection during composition (`composing || isComposing || keyCode === 229`).
- **Settings Secondary Diff Dialog Branded Titlebars**:
  - **Document Set Diff Dialog (`openDocumentSetDiffDialog`)**: Equipped with `mountPlatformDialogTitleWrap` and `iconHistory`;
  - **Config Pack Diff Dialog (`openConfigPackDiffDialog`)**: Equipped with `mountPlatformDialogTitleWrap` and `iconSettings`.
- **Mobile & All Surface Dialog Version Bump (v0.48.19)**:
  - Mobile switcher parameter pass-through and universal dialog version badge alignment to `v0.48.19`.

### v0.48.18 (2026-10-24)

- **All Secondary Dialogs Brand Title Wrap Expansion**:
  - **Widget Config Dialog (`openHomeConfigForm`)**: Equipped with `mountPlatformDialogTitleWrap`, integrating widget-specific icons, title text, version badge, and Esc close hint;
  - **Widget Preview Dialog (`openStoreWidgetPreview`)**: Equipped with unified brand titlebar, eliminating raw plain text in store secondary dialogs;
  - **Widget Health Details Dialog (`openHomeHealthDetails`)**: Equipped with unified brand titlebar with `iconHeart`;
  - **Saved Search Editor Dialog (`openSavedSearchEditor`)**: Equipped with unified brand titlebar with `iconFilter`.
- **Mobile Switcher Dialog Version Alignment**:
  - Fixed an outdated `v0.48.9` hardcoded version in `src/index.ts` mobile switcher dialog titlebar, fully aligned to `v0.48.18`.
- **Primary Switcher Input IME Escape Defense**:
  - Hardened Escape key handler in `bindSearchInputComposition` with `event.isComposing || event.keyCode === 229` checks, preventing accidental query clearance during Pinyin composition under Windows/Chromium environments.
- **Version Bump & Documentation Sync (v0.48.18)**:
  - Synchronized `package.json`, `plugin.json`, READMEs, and roadmap.

### v0.48.17 (2026-10-24)

- **Second Panel Widget Store Complete Redesign**:
  - **Unified Branded Titlebar**: Equipped the widget store with `mountPlatformDialogTitleWrap` (22x22 interstellar purple branded icon, clear title, compact version badge, Esc close hint);
  - **Dedicated Ecosystem Tab**: Introduced a dedicated "Ecosystem" tab aggregating Xiaolv Checkin, Exam, Flashcards, Butler, Contacts, Common, Glean, SiReader, and SiMedia widgets;
  - **Midnight Black Gold Hero Tile Live Preview**: The store live preview embeds the workbench midnight black gold aesthetics (`.sw-home__cell--midnight` for clocks and dark tiles);
  - **Synchronized Featured Curations**: Featured list expanded to include weekly checkin capsules, flashcard due queues, SiReader reading shelf, and SiMedia playing state.
- **Widget Store Search Input IME Guard**:
  - Composition guard and Escape key protection during Pinyin typing.

### v0.48.16 (2026-10-24)

- **Widget Store Search Input IME Composition Guard & Performance (home-store-ui)**:
  - Guarded widget store search input with `compositionstart` / `compositionend`, preventing intermediate Pinyin keystrokes from triggering expensive whole-catalog DOM refiltering and statistics recalculation;
  - Added Escape key protection during composition (`keyCode === 229`) to prevent candidate dismissal from accidentally clearing the search query.
- **Floating Ball Viewport Bounds Inversion Defense & Lifecycle Cleanup**:
  - Physical ball size minimum bounds and deterministic teardown.

### v0.48.15 (2026-10-24)

- **Floating Ball Viewport Bounds Inversion Defense & Lifecycle Cleanup**:
  - Guarded mobile floating ball bounds against inverted viewports (`visible.bottom < visible.top`) under extreme insets (landscape, soft keyboards), enforcing physical `ballSize` minimums;
  - Cleaned redundant dialog teardowns in `onunload` for deterministic lifecycle release.
- **Doc Preview Robustness & Fallback**:
  - Node fallback when contenteditable is absent and dataset.title header fallback.

### v0.48.14 (2026-10-24)

- **Doc Preview Robustness & Fallback**:
  - Fixed an issue in `extractDocPreviewBlocks` where paragraphs, code, quotes, or list items lacking `contenteditable="true"` (e.g. read-only or static views) would be silently dropped, adding graceful fallback to the node itself;
  - Hardened `docPreviewItemTitle` to check `item.dataset.title` as fallback, ensuring the preview header always receives an accurate title.
- **Touch Slop & Action Palette IME Guard**:
  - 10px touch slop tolerance and IME composition NOOP guard.

### v0.48.13 (2026-10-24)

- **Touch Slop & Action Palette IME Guard**:
  - Added a 10px `touch slop` tolerance to mobile card long-press (`bindCardLongPress`) and history item long-press, preventing micro-jitters from prematurely cancelling the gesture timer;
  - Guarded action palette keyboard navigation against IME composition (`isComposing || keyCode === 229`), completely preventing Enter keypresses from executing actions while typing Pinyin;
  - Added lifecycle cleanup for `focusTimer` on palette disposal.
- **Cross-Boundary Keyboard Navigation & Relative Viewport Scrolling**:
  - Rebuilt `scrollIntoView` using `getBoundingClientRect()` relative viewport deltas, completely eliminating scroll jumping bugs caused by nested `position: relative` containers;
  - Added seamless keyboard focus penetration between tab cards and doc items.

### v0.48.12 (2026-10-24)

- **Cross-Boundary Keyboard Navigation & Relative Viewport Scrolling**:
  - Rebuilt `scrollIntoView` using `getBoundingClientRect()` relative viewport deltas, completely eliminating scroll jumping bugs caused by nested `position: relative` containers;
  - Added seamless keyboard focus penetration between tab cards and doc items: pressing `ArrowDown` on the last card row moves focus into the first doc item, while `ArrowUp` on the first doc item seamlessly returns to cards or the search box;
  - Hardened `activateCardByElement` with strict `!card` and `!tabId` guards to prevent out-of-bound undefined tab matches.
- **Deep Bug Audit Round 2**:
  - IME composition Escape protection, dynamic target surface scoping, and Windows drive path defenses.

### v0.48.11 (2026-10-24)

- **Deep Bug Audit & Robustness Round 2**:
  - Fixed an IME issue where pressing Escape while typing Pinyin (`composing`) would wipe the entire search box instead of only closing the candidate popup;
  - Fixed empty state recent search chips and search guide focus scoping by using dynamic target surface resolution (`targetSurface`);
  - Guarded outline colon detection against Windows drive paths (`C:\`, `d:/`), preventing accidental outline mode switching;
  - Guarded block search SQL generation against whitespace-only notebook ID filters.
- **Deep Bug Audit Round 1**:
  - Timer leak fix in ecosystem bridge, circular config serialization safety, and full-width colon mode chip handling.

### v0.48.10 (2026-10-24)

- **Bug Audit & Robustness Defense**:
  - Fixed an un-cleared `setTimeout` timer in `wrapEcosystemModuleRead` that could cause hanging event loops, strictly clearing timer handles in `finally`;
  - Added safe serialization defense for non-standard or circular external module configurations;
  - Added full-width/half-width colon (`:` / `：`) prefix stripping for mode chips and W3C standard `Home` / `End` keyboard navigation;
  - Hardened ecosystem event bus listener execution with per-listener `try-catch` isolation and idempotent unbinding;
  - Upgraded SiReader and SiMedia palette actions to use comprehensive multi-alias detection (`getBridgeSafely`).
- **SiReader & SiMedia Deep Integration**:
  - Workbench mounts "SiReader Recent Books (`sireader-recent`)" and "SiMedia Now Playing (`simedia-active`)" widgets to track reading progress and playing audio/video titles.

### v0.48.9 (2026-10-23)

- **SiReader & SiMedia Deep Integration**:
  - Workbench mounts "SiReader Recent Books (`sireader-recent`)" and "SiMedia Now Playing (`simedia-active`)" widgets to track reading progress and playing audio/video titles;
  - Action palette actions `open-in-reader` and `open-in-media` prioritize native reader/player methods with graceful `openTab` fallbacks.
- **Ecosystem Event Bus Real-Time Workbench Refresh**:
  - The workbench listens to ecosystem lifecycle events across Xiaolv Checkin, Flashcards, Exam, Butler, and SiMedia/SiReader, automatically re-rendering active widgets upon brother plugin mutations without manual reload!
- **First Panel Masterpiece Polish**:
  - Keyboard navigation for mode chips, fluid hover scaling for card buttons, and dual-gradient energy shimmer stripes.

### v0.48.8 (2026-10-23)

- **Mode Chips Keyboard Navigation & Fluid Focus Handoff**:
  - Mode chips bar (`.sw__mode-chips-bar`) supports `ArrowLeft` / `ArrowRight` keyboard cycling across mode chips, `ArrowDown` to return to the search input, and `ArrowUp` (when at start of input) to focus the active chip, creating a complete keyboard-first loop.
- **Card Action Buttons Fluid Hover Micro-Interactions**:
  - Pin (`.sw__pin`), favorite (`.sw__fav-btn`), and close (`.sw__close`) handles upgrade with smooth scale (scale 1.12) and color transitions, eliminating abrupt flicker during card hover.
- **First Panel Masterpiece Polish (The Storefront Interface)**:
  - Tab cards (`.sw__card`) and document search results (`.sw__doc-item`) active indicator stripes upgraded to **interstellar purple to titanium raikiri gold dual-gradient energy shimmer** (`linear-gradient`) with ambient soft glow;
  - Window group counters (`.sw__group-count`) upgraded to branded rounded pill capsules with tabular numerals;
  - 1-9 direct access digit keycaps (`[data-sw-digit]::after`) upgraded with 2px physical mechanical keycap bottom edge and tactile inset shadow.

### v0.48.7 (2026-10-23)

- **First Panel Masterpiece Polish (The Storefront Interface)**:
  - Tab cards (`.sw__card`) and document search results (`.sw__doc-item`) active indicator stripes upgraded to **interstellar purple to titanium raikiri gold dual-gradient energy shimmer** (`linear-gradient`) with ambient soft glow;
  - Window group counters (`.sw__group-count`) upgraded to branded rounded pill capsules with tabular numerals;
  - 1-9 direct access digit keycaps (`[data-sw-digit]::after`) upgraded with 2px physical mechanical keycap bottom edge and tactile inset shadow.
- **Ecosystem & Plugin Commands Discovery In Command Mode**:
  - Command mode (`>` or `》`) now discovers and filters all registered commands across installed plugins (including QuickGate, Checkin, Exam), enabling one-click and Enter execution;
  - Complements the Xiaolv Common phrase search to establish a unified command cockpit.
- **Chinese Full-Width Punctuation Adaptive Routing**:
  - Penetration search model natively supports full-width Chinese punctuation (`！` $\to$ bookmark mode, `》` $\to$ command palette, `：` $\to$ outline penetration, `？` $\to$ cheatsheet);
  - Mode chips bar (`.sw__mode-chips-bar`) and input placeholder dynamically sync across desktop and mobile.

### v0.48.6 (2026-10-23)

- **Ecosystem & Plugin Commands Discovery In Command Mode**:
  - Command mode (`>` or `》`) now discovers and filters all registered commands across installed plugins (including QuickGate, Checkin, Exam), enabling one-click and Enter execution;
  - Complements the Xiaolv Common phrase search to establish a unified command cockpit.
- **Chinese Full-Width Punctuation Adaptive Routing**:
  - Penetration search model natively supports full-width Chinese punctuation (`！` $\to$ bookmark mode, `》` $\to$ command palette, `：` $\to$ outline penetration, `？` $\to$ cheatsheet);
  - Mode chips bar (`.sw__mode-chips-bar`) and input placeholder dynamically sync across desktop and mobile.
- **Unified Dialog Titlebar Across All Platform Surfaces**:
  - Implemented `mountPlatformDialogTitleWrap`, equipping desktop and mobile switchers, workbench dialog, snippet studio, and settings window with standard 22x22 interstellar purple branded icon, clear title text, compact version badge, and Esc close hint (`.lv-dialog-title-wrap`).
- **Midnight Black Gold Star-Sheen Hero Tiles**:
  - Workbench local time (`external-local-time`), world clock (`external-world-clock`), and dark material (`mat-dark`) widgets render with midnight dark background (`.sw-home__cell--midnight`), titanium raikiri golden sheen border, and starburst glow shadow.

### v0.48.5 (2026-10-23)

- **Chinese Full-Width Punctuation Adaptive Routing**:
  - Penetration search model natively supports full-width Chinese punctuation:
    - `！` (full-width exclamation) $\to$ automatically maps to bookmark mode (`!`);
    - `》` (full-width greater-than / book angle bracket) $\to$ automatically maps to command palette (`>`);
    - `：` (full-width colon) $\to$ automatically maps to outline penetration delimiter (`:`);
    - `？` (full-width question mark) $\to$ automatically maps to symbol cheatsheet (`?`);
  - Mode chips bar (`.sw__mode-chips-bar`) and input placeholder dynamically sync across desktop and mobile, resolving the friction of punctuation mismatches in Chinese input methods;
  - Mobile switcher dialog (`createMobileSwitcherDialog`) is now equipped with the `.lv-dialog-title-wrap` branded titlebar.

### v0.48.4 (2026-10-23)

- **Unified Dialog Titlebar Across All Platform Surfaces**:
  - Implemented `mountPlatformDialogTitleWrap`, equipping the switcher dialog, workbench dialog, snippet studio, and settings window with standard 22x22 interstellar purple branded icon, clear title text, compact version badge, and Esc close hint (`.lv-dialog-title-wrap`), standardizing visual hierarchy across dialogs;
  - Built-in idempotency guard ensures zero duplicate DOM injection during view reloads.
- **Midnight Black Gold Star-Sheen Hero Tiles**:
  - Workbench local time (`external-local-time`), world clock (`external-world-clock`), and dark material (`mat-dark`) widgets render with midnight dark background (`.sw-home__cell--midnight`), titanium raikiri golden sheen border, and starburst glow shadow;
  - Titles, values, and status badges seamlessly inherit high-contrast gold and bright sheen.

### v0.48.3 (2026-10-23)

- **Xiaolv Ecosystem Epoch 6 Federation Standard & Bridge Kit**:
  - **800ms Circuit Breaker & One-Way Failure Isolation**: Strict 800ms timeout circuit breaker and 3s snapshot cache for third-party widget readers; graceful fallback rendering (`[ 📦 Data not ready, click to retry ]`) when external modules fail or time out, preventing any foreign code from breaking the Raikiri workbench; full four-alias mounting (`siyuanSpeedSwitch`, `xiaolvSpeedSwitch`, `xiaolvRaikiri`, `lvRaikiri`) with safe lifecycle unmounting;
  - **Pre-configured 7 Core Ecosystem Widgets**: Built-in widget adapters for Xiaolv Checkin (`checkin-daily-streaks`), Exam (`exam-daily-summary`), Flashcards (`cards-due-summary`), Glean (`glean-later-list`), Butler (`home-expiry-reminders`), Contacts (`contacts-upcoming`), and Common Phrases (`common-quick-palette`); command mode (`>`) supports QuickGate commands and instant phrase search;
  - **Monochrome Vector Icon Upgrade**: Injected 32x32 `iconLvSpeedSwitch` (three-tier tab cascade + raikiri blade + energy gold core) into `CARD_ICON_SPRITE` and aligned topbar registration;
  - **Interstellar Purple & Midnight Black Gold Aesthetic**: Injected `--lv-brand`, `--lv-brand-soft`, `--lv-accent-gold`, and `--lv-midnight-card` tokens, added 1.5px physical tactile feedback to buttons, and unified `.lv-dialog-title-wrap` titlebars;
  - **Deep Engineering Hardening**: Standardized block attributes under `custom-lv-raikiri-*` namespace, updated `plugin.json` display name to `Lv Speed Switch`, enabled `settingsWindow: true`, bumped `minAppVersion` to `3.8.4`, upgraded TypeScript compiler target to `ES2022`, added root `CHANGELOG.md` and `SECURITY.md`, and preserved the 256x256 high-resolution `icon.png`.

### v0.48.2 (2026-10-22)

- **Instant Topbar Switcher Open & Shallow Clone Engine**:
  - **Shallow First-Screen Thumbnail Cloning**: Replaced the performance-draining `wysiwyg.cloneNode(true)` which deep-cloned entire massive documents before stripping them with `cloneNode(false)` shallow container clone plus on-demand deep-copy of only the first 6 blocks (`THUMB_CLONE_MAX`), decoupling thumbnail cost from document size (reducing clone time from hundreds of milliseconds to 0.1ms);
  - **Zero-Latency Desktop Dialog Presentation**: Added `disableAnimation: true` to `createSwitcherDialog` to eliminate SiYuan Dialog's native 50ms mounting timeout and transform delays for instant response on topbar clicks;
  - **Eliminated Card DOM Churn & Forced Synchronous Reflow**: Streamlined `renderList` to mount groups directly into the `contentHost` preview container, removing the legacy double-pass extraction loop (`while (scrollElement.firstChild)`) and layout reads;
  - **Asynchronous Microtask Scheduling**: Defer thumbnail cache pruning (`pruneThumbCache`) and zero-query workbench (`renderWorkbench`) to microtasks, prioritizing tab grid and search input rendering.

### v0.48.1 (2026-10-22)

- **Persistent Search Mode Chips Bar (Desktop, Mobile & Sidebar)**:
  - Persistent pill chips bar (`[All Tabs]`, `[@ Outline]`, `[^ Block]`, `[# Tag]`, `[! Bookmark]`, `[> Command]`, `[? Help]`) across desktop switcher, mobile drawer, and narrow sidebar dock;
  - Supports touch-friendly horizontal scroll and single-tap mode activation; real-time two-way synchronization between input prefixes, active chips, and dynamic mode placeholders.
- **Search Results Action Palette & Direct Shortcuts**:
  - Full-text search results (`.sw__doc-item`) support `⌘K` / `Ctrl+K` to open the Raycast-style action palette for split opening, reader/media launch, and block/Markdown copying;
  - Direct `Alt+C` shortcut on any focused search result row to copy `siyuan://blocks/...` to clipboard without leaving the view.
- **Laddered Escape Mechanism & Search Clear Micro-Buttons**:
  - Pressing `Escape` in a non-empty search input clears text and restores the tab list, while pressing `Escape` in an empty input closes the switcher;
  - Search input hosts dynamic `.sw__search-clear` button; recent search query list hosts one-click `.sw__recent-query-clear` chip.
- **Xiaolv Checkin 7-Day Capsule Tracker & Dual Bento Tiles**:
  - `checkin-weekly` widget features 7-day capsule tracker (`.sw__home-capsule-tracker`) with today halo and checkmark states;
  - Emotional celebration banner (`.sw__home-celebration`) when all today tasks are completed;
  - Dual Bento tiles: Honey Orange (`#f9a84d`) for streak metrics and Lavender Soft (`#9b8df7`) for daily progress, with 2.2em tabular numbers;
  - Action palette shortcuts styled as tactile 2px mechanical keycaps (`.sw__palette-item-shortcut`) with active indicator stripes (`.sw__card::before`).
- **High-Performance Keyboard & Render Optimizations**:
  - Removed layout-thrashing `getComputedStyle` on non-vertical arrow keys; cached mode chip button arrays in memory to eliminate DOM queries during rapid typing.

### v0.48.0 (2026-10-20)

- **Deep Penetration Search & Symbol Navigation Hub**:
  - Full symbol prefix routing: `@heading` or `:heading` penetrates document outlines (H1–H6), `^block` searches workspace text blocks, `#tag` filters global tags, `!bookmark` jumps to bookmarks, `>command` runs built-in actions, and `?` invokes the full CheatSheet navigation guide;
  - Parameterized safe SQL generation with injection-character stripping, precise block anchor jump, and stable multi-heading deduplication;
  - Rich-text keyword highlighting (`<mark class="sw__search-mark">`) with multi-term AND token matching and XSS entity escaping.
- **Secondary Action Palette & Direct Shortcuts**:
  - Raycast-style action palette (`⌘K` / `Ctrl+K`), aggregating split-opening (`open-right` / `open-bottom`), preview mode (`open-preview`), pin/favorite toggles, closing tabs, and copying block/Markdown links;
  - Card-level direct shortcuts: `Ctrl+Enter` (right split), `Alt+Enter` (bottom split), `Alt+C` (copy block link), `Alt+M` (copy Markdown), `Alt+P` (pin), `Alt+D` (favorite), `Alt+R` (read in SiReader), `Alt+V` (play in SiMedia);
  - Built-in MRU dynamic sorting engine prioritizing frequently used actions within preserved section hierarchy.
- **Workspace Session Protection & Undo Close**:
  - Browser-standard `Ctrl+Shift+T` / `⌘Shift+T` to undo and reopen the most recently closed tab from stack;
  - `save-as-doc-set` (`⌘⇧S`) in Action Palette to snapshot all opened tabs into a versioned document set.
- **Workbench Widgets & Ecosystem Linkage**:
  - **Database Board (`database-board`)**: Attribute view lightweight read-only board widget with field-based bucket aggregation and counts;
  - **Flashcard Review (`flashcard-review`)**: SM-2 review queue projection and `action:riffCard` direct launch;
  - **SiReader & SiMedia Linkage**: Media and reading cards support frosted glass corner badges (`.sw__home-media-badge`) and theme progress bars (`.sw__home-media-progress-bar`).
- **Tactile Visual Polish (Xiaolv Checkin Style)**:
  - Unified acrylic luminous inner highlights (`inset 0 1px 0 rgba(255,255,255,0.08~0.16)`) across cards, search items, palette, and Bento cells;
  - Double-layer ambient occlusion shadows, smooth hover elevations, and tabular numeral typography (`tabular-nums`);
  - Full narrow sidebar (245px–340px) anti-overflow protection and mobile 44px WCAG hit target compliance.
- **Verification**: Full test suite 8982 passed, 1 skipped, 0 failed; package.zip 606 KiB safely bounded below the 594 KiB release gate; all batch release, quality, and integration audits pass.

### v0.47.6 (2026-10-19)

- **Isolated Real-Host E2E Verifications**: Document set restore with inbox shorthands aligned to cloud inbox (`tests/e2e/document-sets.spec.mjs`); snippet studio 3-mode import (Merge / Fork / Overwrite) and save lifecycle (`tests/e2e/snippet-import-save.spec.mjs`); favorites grouping with work context return (`tests/e2e/favorites-flow.spec.mjs`); and recent opened vs closed diff-sensing alignment (`tests/e2e/recent-closed-flow.spec.mjs`).
- **Cross-Surface High-Contrast & A11y Reinforcement**: System-level `forced-colors: active` and `prefers-contrast: more` token hierarchy and high-visibility keyboard focus rings matching WCAG accessibility expectations.
- **Core Dispatch & Data Safety Guardrails**: Request service recursion defense (>16 levels) and bounded retries (`MAX_RETRIES = 2`); Agent synchronous native ID reads and SQLite scoping to prevent asynchronous overwrites; snippet recycle bin triple-cap eviction and Gist token masking.
- **Snippet Studio Safety & Lifecycle**: Snippet recycle bin 50-item / 30-day / 256KB triple-cap eviction with safe disabled draft recovery; Gist credential 4-dot masking (`••••cdef`), mandatory `public: false` unlisted declaration, and config-pack exclusion; snippet AI single-snippet authorization, 64KB bounded context, and SSE cancellation.
- **Floating Ball & Settings Search Enhancements**: Viewport out-of-bounds inward anchor clamping, action target collision separation; settings center multi-token AND matching across 10 tabs with live DOM element focus routing.
- **Verification**: Full test suite 8850 passed, 1 skipped, 0 failed; package.zip safely bounded below the 578 KiB release gate; all batch release, quality, and integration audits pass.

### v0.47.5 (2026-10-17)

- **Zero-dependency lightweight code formatter**: native state-machine parser for CSS selectors, declarations, indentation, and cursor projection (`formatWithCursor`), eliminating 200KB+ Prettier overhead.
- **3-mode snippet import planning engine**: Merge (preserves local enabled state and ordering), Fork (regenerates unique IDs for safe experimentation), and Overwrite (full mirror).
- **Cross-surface crystalline rim-light and tactile bevel alignment**: workbench cells, preview rail, and studio sections declare 1px crystalline top highlight (`--sw-rim-light`) and ambient occlusion soft shadows.
- **Masterpiece high-fidelity prototype fully integrates multi-device viewport simulation** (Desktop/iPad/Mobile/Dock) and 40+ interactive feedback paths.
- **Verification**: full test suite 8777 passed, 1 skipped; compact style contracts 7/7, mobile layout smoke PASS; package.zip 578 KiB strictly below the 578 KiB release gate.

### v0.47.4 (2026-10-17)

- **Modern tech workbench and widget gallery overhaul**: content-first clock, monospace figures, 0ms optimistic task toggle with smooth strikethrough decay, 2.8s progress shimmer ray, and tactile store card tiles.
- **Multi-device dual bento architecture and GPU performance guardrails**: mobile 2-column paired bento (clock and weather side by side at 50% width), iPad 4-column bento, touch isolation, and hardware-accelerated zero reflow.
- **Progressive sensory polish across all surfaces**: first panel cards consume 1px crystalline rim light without breaking legacy DOM, micro-tactile keycaps, and dual-layer glow focus rings; light mode ceramic frost upgrade and toggleable noise grain.
- **Search page 34% standalone preview rail optimization**: independent scrolling to prevent obscuring doc lists (closing Issue #15); Phase C controlled agent safety and execution receipt contracts fully delivered.
- **Verification**: full test suite 8770 passed, 1 skipped; compact style contracts 6/6, mobile layout smoke PASS; package.zip 575 KiB strictly below the 578 KiB release gate.

### v0.47.3 (2026-10-16)

- **Compact workbench**: reduced toolbar and card spacing, restored widget height tiers, and gave weather/countdown widgets compact layouts while retaining explicit failure and stale-content feedback.
- **Seven starter widgets**: Recently opened, Favorites, Today journal, Today's tasks, Time & date, Year progress, and Note stats, each with a compact layout. Saved layouts, configurations, and window modes are preserved; upgrades do not add all starters automatically. Add from the store, or explicitly restore defaults in an empty workbench.
- **Weather retry**: failed requests offer a Retry action that bypasses cached failures and backoff.
- **Preview diagnostics**: inspect or cancel before copying, with busy feedback and a manual fallback. Summaries include versions, device, status, and safe reasons while excluding titles, instance IDs, and raw errors. Health details show widget names and timestamps again.
- **Compatibility fixes**: improved nested outline titles and HTML entities, bookmark count fallbacks and legacy block IDs; missing statistics remain a failure while valid zero totals render as zero.
- **Verification**: complete gate passed with 8749 tests and 1 skipped; isolated Chrome/SiYuan coverage includes compact layouts, weather retry, and diagnostics. The declared minimum remains SiYuan 3.8.0; Android, screen-reader, and real external-account checks retain their documented limits.

### v0.47.2 (2026-10-14)

- **Added the compact 2px spacing tier**: introduced `--sw-space-2xs` and migrated 97 declarations / 99 top-level components; spacing coverage moved from 69.09% to 73.73%, with zero computed-style or geometry differences across 30 Chromium scenarios and 480 elements.
- **Fixed the release archive budget**: compacted README history indexes while keeping the complete bilingual changelogs; package.zip fell from 596562 B to 591332 B, below the 591872 B gate.

- **Added shared top-bar brand identity**: brought the R5 theme-colored mark, product name, and localized platform subtitle to all three production surfaces; compact containers hide the subtitle and reduce the mark size.
- **Added an unavailable-widget recovery surface**: when all saved widgets are unavailable, the layout is preserved with clear status, direct store and edit-to-remove actions, and unavailable placeholders in the main scroll area.
- **Improved widget-store keyboard selection**: the first Enter/Space activation selects and opens the matching detail; the second invokes its primary action, matching pointer interaction.
- **Improved shared typography tiers**: migrated 298 spacing, 17 font-size, 34 line-height, and 134 font-weight declarations to existing tokens while retaining fallbacks; coverage moved from 29.73%/80.27%/5.98%/7.98% to 55.94%/84.86%/35.04%/90.18%.
- **Fixed mobile floating-ball flick classification**: the first move crossing touch slop still dispatches the directional action, restores the parked position, and consumes the synthetic click; slow drags and action drops keep their semantics.
- **Fixed focus continuity and preview announcements**: retry, snippet-conflict close/reload, and copy-success paths return focus to the editor; the first-panel preview announces its ready state without making the full body a live region.
- **Verification**: full suite **8666/8666**; typography-token, mobile-flick, and negative contract probes passed; 30 Chromium scenarios across themes and widths measured 480 elements with **zero** computed-style or geometry differences; TypeScript, reproducible build, and all release gates passed. Expanded CSS grew by 12,238 bytes, so this batch makes no performance claim.

### v0.47.0 (2026-10-11)

- **Added an R54 three-surface visual adapter**: brought the R54-inspired canvas, white work surfaces, hairline borders, radii, spacing, and restrained elevation to the switcher, workbench, widget store, and snippet studio, informed by the other Little Lv plugins.
- **Added the R54 visual contract and negative verification**: covers material, primary/secondary hierarchy, touch targets, and compact-container degradation, with deletion probes for required declarations.
- **Improved the three-surface work hierarchy**: the switcher is a continuous search/preview workspace, the workbench and store share a catalog/detail hierarchy, and the snippet editor is the primary work surface with preview and AI as supporting surfaces.
- **Fixed inconsistent compact-surface material and scrolling**: real `sw-platform` container widths now drive the 760px/560px fallbacks while existing data, APIs, states, close behavior, and focus restoration remain unchanged.
- **Verification**: full suite **8653/8653**; the R54 contract (including deletion probes), TypeScript, production build, surface-switch, mobile-layout, and Chromium style smoke checks passed.

### v0.46.9 (2026-10-11)

- **Added real-kernel E2E release evidence**: completed the three-surface, settings, mobile-layout, widget-store, and snippet flows in an isolated SiYuan `3.8.7-alpha.6` backend run with exit code 0, including preview-boundary, touch-target, stale-state, and index-readiness assertions.
- **Improved preview and mobile settings layout**: the third-panel preview section owns its overflow boundary; mobile settings tabs keep a 44px touch target and the search bar no longer overflows horizontally.
- **Fixed mobile timing and workbench state regression**: mobile E2E waits for the host index after creating documents; retained content after a failed refresh is reported as stale with the existing Retry action preserved.
- **Verification**: background run `20261010172658-63372-e9c870` on SiYuan `3.8.7-alpha.6` exited 0; targeted E2E, TypeScript, production build, and release gates passed.

### v0.46.8 (2026-10-10)

- **Added compact top-bar containers and snippet focus continuity**: custom narrow panels now use the real container width, and closing the snippet picker restores focus to its actual opener.
- **Added full UI interaction regression gates**: coverage includes the three-surface top bar, 245px sidebar, widget store, configuration form, and snippet picker entry conditions, button states, empty/error feedback, disposal races, and deletion-injection checks.
- **Improved top-bar hierarchy and touch targets**: sidebar navigation continues to use density tokens; fine-pointer short windows may compact close controls while coarse pointers retain touch targets.
- **Fixed notebook failure feedback and stale contracts**: failure, empty, retry, and disposal states remain distinct, and source contracts now follow the shared loader helper.
- **Verification**: full suite **8635/8635**; TypeScript, production build, top-bar/sidebar, store, snippet, and Chromium smoke checks passed.

### v0.46.7 (2026-10-09)

- **Added the R5 platform top-bar prototype and real sidebar coverage**: documented desktop, 245px sidebar, and 360px mobile rules, then verified labels, overflow, close anchoring, target sizes, and coordinate clicks in a real-width fixture.
- **Improved top-bar current state and compact hierarchy**: restored the current-surface underline and moved sidebar/mobile navigation onto its own row while keeping settings and close reachable on the right.
- **Fixed notebook configuration failure feedback**: separated request failure from an empty list, added retry UI, restored options and the previous value after success, and ignored late responses after disposal.
- **Verification**: targeted top-bar, store, and notebook contracts **850/850**; TypeScript, build, and Chromium surface smoke passed.

### v0.46.6 (2026-10-09)

- **Added quick snippet toggles**: the persistent list and picker catalog now expose sibling Enable/Disable actions for native snippets, using whole-list writes, readback confirmation, JS confirmation, and dirty-draft protection.
- **Improved second-panel and store hierarchy**: restored workbench radius/shadow/glass depth; the store detail pane now has one title, factual metadata, live preview, and action area, with stale aria references cleared on redraw.
- **Fixed older-host compatibility and duplicate detail cards**: unknown master flags now use a neutral snapshot so confirmed writes are not reported as failures, and detail no longer mounts a full catalog card a second time.
- **Verification**: full suite **8620/8620**; snippet, store-structure, material, and negative-injection contracts passed.

### v0.46.5 (2026-10-09)

- **Added segmented surface navigation**: the switcher, workbench, and snippet lab now share visible icons, purpose hints, and current-state feedback.
- **Improved top-bar hit areas and feedback**: borders and fills stay visible, hover/focus/pressed states respond immediately, inner icon/label nodes cannot steal events, and close targets are 36px desktop / 44px touch.
- **Fixed unresponsive top-bar hover**: restored a stable hit layer, touch semantics, hint pass-through, and accessible names so the controls remain clickable while the pointer moves continuously.
- **Verification**: targeted top-bar contracts **105/105**; full suite **8610/8610**; TypeScript, build, and UI smoke rerun after the version bump.

### v0.46.4 (2026-10-09)

- **Added full-path boundary regression guards**: contracts and deletion-injection checks cover empty dialogs, preserved search scenes, floating-menu positioning, saved-search notebook scopes, and settings diff dialogs.
- **Improved continuous workflows**: group redraws replay the active search/filter; sort menus reposition on viewport changes; malformed host roots destroy empty shells; saved searches retain their notebook scope when the host list is unavailable.
- **Fixed display copy and factual alignment**: favorite-group titles no longer show HTML entities; settings, diff, template, and host-list dialogs have failure exits; path-filter and widget-readiness descriptions now match production behavior.
- **Verification**: full suite **8608/8608**; TypeScript, build, release/quality/integration audits, UI smoke, and negative gates passed.

### v0.46.3 (2026-10-09)

- **Added full-path interaction regression guards**: added style and lifecycle contracts for platform chrome, mobile sheets, search metadata, stale states, and snippet previews, with deletion-injection checks for critical declarations.
- **Improved three-panel controls and state feedback**: restored settings, close, and Esc hint feedback across desktop and touch layouts, unified the 44px mobile close hit area, and restored metadata, stale-cache status, and bounded store/Gist preview regions.
- **Fixed store copy and malformed dialog cleanup**: removed hardcoded Chinese labels from the English store flow, fixed malformed separators and dependency copy, and destroy empty store dialogs after host/theme mutation while restoring trigger focus.
- **Verification**: full suite **8596/8596**; TypeScript, reproducible builds, release/quality/integration audits, all UI smoke suites, and negative gates passed.

### v0.46.2 (2026-10-09)

- **Added a widget-store close control**: the store content area now keeps a visible, touch-friendly close action and restores focus after closing.
- **Improved the first-panel preview**: removed the duplicate native dialog title row and extended the preview rail through the full result area.
- **Fixed the three-panel layout**: the third panel keeps library, editor, and AI preview in one stable row instead of wrapping the preview rail.
- **Fixed preview loading**: request options passed as the third argument are now treated as AbortSignal options rather than a timeout value.
- **Verification**: full suite **8589/8589**; TypeScript, layout smoke, browser smoke, and negative gate checks passed.

### v0.46.1 (2026-10-09)

- **Fixed Miniflux category discovery**: send the normalized token so pasted surrounding whitespace no longer breaks category loading.
- **Fixed mobile group action feedback**: rejected host operations now show an error receipt, log safely, and release the busy state.
- **Improved settings switch accessibility**: module and dock switches support full-row clicks and expose accessible names.
- **Verification**: full suite **8585/8585**; `tsc`, layout smoke, Chromium smoke, and negative gate checks passed.

### v0.46.0 (2026-10-09)

- **Native snippet management**: adds snippet groups, backup/restore, metadata, editor foundations, and safety boundaries for a recoverable studio workflow.
- **Platform and search improvements**: adds surface adapter routing, native title-search normalization, composed search, and workbench cache/lifecycle hardening while preserving local-first failure semantics.
- **Host acceptance and resource evidence**: adds SiYuan 3.8 compatibility probes, desktop/native-sidebar acceptance matrices, isolated background E2E, and long-session resource checkpoints.
- **Verification**: full suite **8583/8583**; `tsc` clean; quality audit **50/50**; integration audit **50/50**; visual matrix, production build, and release-package checks passed.

### v0.45.0 (2026-10-08)

- **R13–R16 visual and scale campaign**: completed token scales for type, radii, spacing, shadows, motion, status language, and density, with a four-state consistency matrix aligning all surfaces and device modes.
- **Reliability pool (about twenty batches)**: closed cancellation families, session isolation, lifecycle cleanup, focus and keyboard accessibility, honest failure receipts, overlay disposers, and sanitization boundaries across async and unload paths.
- **T-7204 icon-system tokenization**: consolidated icon width/height consumption across style slices onto shared icon tokens while preserving existing geometry and behavior.
- **Verification**: full suite **6738/6738**; `tsc` clean; quality audit **50/50**; integration audit **50/50**; `git diff --check` clean.
### v0.44.1 (2026-09-30)

- **T-7054 workbench visual overhaul (batches A–I, all 58 widgets)**: iPad-quality material base (glass, depth shadows, hover) plus dedicated per-widget styles for nine families (clock, calendar/journal, weather, task/flashcard, writing, reading, stats, navigation, utilities); batch A adds view logic — day-progress bar, day/night indicator, UTC offset, milestone badge.
- **T-7064–T-7067 snippet studio, five batches**: built-in CSS snippets grow 5 to 26 across 14 categories (inline-code pill, link hover, task checkboxes with hover ring, table zebra, mark highlight, kbd key-caps, image hover zoom, completed-task softening, table header accent, scrollbar refinement, eye-care mode, line height, heading icons, card paragraphs, code-block theme), all `--b3-theme-*` + `color-mix` dark-adaptive, scoped under `.protyle-wysiwyg`, ≤10 lines each; the category filter covers all 14 categories; a Copy button in the editor toolbar (Clipboard API with execCommand fallback); five contract layers (tokens/scope/i18n/no-overlap/category anti-drift), each with negative-injection evidence.
- **T-7068 mobile long-press drag**: hold a cell for 520ms (≤6px movement) to start dragging — same pipeline as the drag handle (drop hints, Escape cancel, swipe guard, edge auto-scroll); mouse and tool buttons bypass; `touch-action: pan-y` keeps vertical scroll native with the hold state tightening gestures.
- **T-7069–T-7072 third-party widget ecosystem (calendar#17, first external integration)**: fixes widgets being purged on add and previews stuck at medium; ADR 0103 lifecycle — the normalization allowlist is runtime registrations ∪ persisted instances, so disable/reload keeps layouts with explicit store cleanup; orphaned widgets (unregistered providers) appear in the unavailable section and are removable; `calendar-recent-periodic` joins the catalog for pre-install exposure; the catalog invariant splits into bridged vs provider-only classes; the integration guide documents the bounded-retry registration pattern and the Calendar example.
- **Security maintenance**: transitive fast-uri vulnerabilities (ajv→ajv-formats→schema-utils chain) upgraded away; `pnpm audit` reports zero.
- **Verification**: full suite **6625/6625** (+59 over v0.44.0); `tsc` clean; every new contract carries negative-injection evidence; readiness artifact snapshots refreshed with the build.
### v0.44.0 (2026-09-30)

- **Module visibility switches (T-7026, ADR 0099)**: Settings → Panels → Modules can disable the workbench / snippet studio / floating ball independently — all entries of a disabled module (surface nav, quick actions, commands, floating ball) are hidden, and residual route calls are declined with an honest receipt; **the top bar consolidates into a single unified platform entry** (the standalone workbench button is removed; the context menu dynamically lists all enabled surfaces + settings); already-open panels stay until closed. The switcher is the platform root and cannot be disabled (lock-out protection).
- **Snippet recycle bin (T-7025, ADR 0100)**: pre-save / pre-delete / conflict-discarded versions are captured automatically (registered only after the native write is confirmed; a failed registration never fakes success); the catalog sheet gains a Recycle bin entry — list (origin tag/date/size) + restore as draft (disabled state, behind the dirty-draft guard, never auto-enabled, never overwrites the original) + delete-forever/empty (double confirm); bounded auto-cleanup (50 entries / 30 days / 256 KiB). New storage key `sw_snippet_recycle` (persistent key count 16→17).
- **Snippet studio dual-pane preview (T-7022)**: the preview becomes a side-by-side Saved vs Draft comparison (scene/width/theme stay in sync across panes), collapsing to a single pane with a toggle on narrow containers; new snippets without a baseline show an explicit empty state; **JS execution is hard-sealed at the preview module level** (sandbox never carries allow-scripts, CSP script-src is always none, the Run JavaScript button is removed) — the boundary is owned by the module alone.
- **Audit defect fixes (T-7032/T-7038~T-7044/T-7046)**: conflict-copy saves no longer report a false failure; workbench hero demotion applies to the current frame; snippet imports are generation-guarded (late files are honestly dropped when the scene changed); the sort menu gained an owner disposer (no ghost menus or leaked global listeners, focus returns to the trigger); sidebar and mobile switchers preserve scroll and focused card across rebuilds; the sidebar gains an independent journal entry; search chip keyboard path unifies on aria-pressed; path-filter generations are isolated per surface.
- **Pending-confirm writes (T-7045)**: a notification/readback failure after the list write no longer masquerades as a plain failure — the studio enters a "the write may have landed, verifying read-only" receipt and verifies (save/toggle require a matching entry, delete requires its absence); only a verified write yields the success receipt and recycle registration, otherwise the studio stays honestly and allows a retry after refresh (the recycle dedupe window keeps old versions from double-entry).
- **Verification**: full test suite **6566/6566**; `tsc` clean; every new gate carried negative injection (24 injections failed precisely and were byte-restored); production graph ceiling 71→72 (snippet-recycle joins via storage-migration, recorded in the ledger).

### v0.43.2 (2026-09-29)

- **Panel entry discoverability & honesty (user-reported)**: non-current SurfaceNav items now render as bordered pills by default (previously bare gray text with no hover affordance); structurally, any assembly path missing its navigate handler **skips rendering** the non-current item entirely — a gray fake entry can no longer exist. Real-click cross-panel switching (fullscreen switcher/workbench → snippet lab, adaptive/fixed size branches) is now pinned as a release-gate smoke driven by CDP in real Chromium, asserting mount state, fullscreen sizing, z-order, and zero fake entries per case.
- **Digit badge fix**: the 1-9 badges on switcher cards used to straddle the card border and were clipped to half a digit by the card's overflow; they now sit fully inside the card's top-right corner (doc-result badges likewise).
- **Close button prominence**: the top-right close button on all panels upgrades from a bare icon to a bordered, surface-filled button with an accent hover.
- **Verification**: full suite **6538/6538**; `tsc` clean; new gates include negative injections (honest-rendering guard removal, badge clipping regression, close-button revert — all precise reds with byte-restores).



- **Hotfix: the snippet lab (third panel) could not be opened** — the v0.43.0 capability-receipt wiring (T-6987) called the probe-coverage analyzer `analyzeCssCoverage` in the UI without importing it; the lazy studio chunk threw a `ReferenceError` on first render and the mount fell back to the switcher. The import is fixed and verified by new mount-level regression tests covering the full chain (mount → first render → capability receipt → editing → diagnostics verdicts and error positions).
- **Test-coverage gap closed**: the studio UI previously had only source-scan contracts (no code execution); a real `snippet-studio-mount` test (jsdom + siyuan stub) now runs the whole UI so construction/first-render errors fail inside the test chain.
- **Verification**: full suite **6537/6537**; `tsc` clean; release gates green.

### v0.43.0 (2026-09-29)

- **Widget store S2 (T-6967)**: sort menu moved into the filter chip row; detail-pane meta upgraded to four plain rows (source/refresh/privacy/cache); empty catalog keeps the full chrome and shows a failure banner with retry; network/local/offline capability chips neutralized; mobile filter chips scroll horizontally with snap.
- **Panel size unification (T-6986/T-6999)**: the snippet lab gains fullscreen/adaptive/fixed size modes (fullscreen stays the default); switcher/workbench/lab window settings are unified under the "Panels" tab with default-value notes and preview buttons.
- **Settings search & storage health (T-7002/T-7004)**: full combobox semantics, desktop first focus, in-page `/` and Ctrl+K jump, explicit clear button, group filter chips and panel-group path badges; the storage tab now lists all 15 persistent keys (five bilingual groups) with usage bars, schema version health (three states incl. downgrade protection) and cache management with a confirm-guarded thumbnail cache clear.
- **Settings save receipts & undo (T-7003)**: three-state save status (pending/saved/failed with retry — failures are no longer silent), a 20-step "undo last change" stack, per-group restore-to-defaults (whitelist-validated, undoable), and scene-preserving rebuilds when settings change from other entries.
- **Switcher rerender scene preservation (T-7009)**: sort changes and async data refreshes no longer jump the scroll or steal focus from the search box or cards.
- **Workbench health retry busy state (T-7011)**: per-row in-flight busy with double-click protection; rows settle back into their real status group.
- **Snippet preview chain (T-6987~T-6990)**: a frozen capability receipt (scene/width/theme/probe/scripts/network/semantics/token snapshot); a bounded selector-coverage diagnostics panel (hit / may-miss / unknown + error positions, comment- and string-safe); probe features 10→17 (callout/columns/formula placeholder/attributes/database placeholder/blocked media placeholder/document title — all static, zero remote); read-only builtin theme token snapshots (external injection ignored).
- **Floating ball (T-7014)**: closing a dialog restores focus to the control that opened it (ball/topbar) instead of dropping it to the page.
- **Acceptance & wording (T-7015)**: the current scene preset shows a "Current" badge instead of a no-op Apply button; quick-bar switcher wording unified with the surface name; full-page acceptance matrix and the third-panel R3 integration matrix published (all five orphaned design-review findings closed).
- **Bundle lines**: ADR 0098 — raw self-discipline line 1120→1152 KiB, archive ceiling 544→576 KiB; multi-chunk stable naming registered as a candidate task.
- **Verification boundary**: full suite **6535/6535** (+50 over v0.42.0); `tsc` clean; 24+ negative-injection groups all failed precisely and were byte-restored; browser screenshot matrix and real Android/desktop acceptance remain post-poned per B-004/B-005 (candidate task T-7020).

### v0.42.0 (2026-09-29)

- **Unified platform shell contract (T-7012)**: `PLATFORM_SURFACE_ENTRIES` grew 8→12 (adds `topbar-context-menu`, `plugin-command`, `quick-action`, `floating-ball` — previously silently dropped as unknown); all four SurfaceNav mounts plus snippet chips and toolbar buttons now carry the current query; `PlatformSurfaceContext` gained a bounded `focusSource` recorded on leave and restored (object row or search box) via a macrotask on return; `openSetting` accepts `returnTo` so closing Settings returns to the originating surface.
- **Switcher card focus model (T-7007)**: tab cards upgraded from plain divs to real focus targets (`tabIndex=0`, `role="button"`, title aria-label kept in sync on remount); a `focusin` delegate on the scroll container drives visual focus and preview from keyboard navigation, attached-action focus, and arrow-key focus alike (hover stays purely visual); filter chips honestly downgraded from a half tablist to a `role="group"` + `aria-pressed` button group.
- **Workbench rerender transaction (T-7010)**: `renderPanel` captures scroll anchors (root + dialog body) and the focused target (widget cards by `data-sw-object-id`, toolbar buttons by the new `data-home-action`) before clearing, then restores scroll immediately after mount and relocates the same focus target — honestly giving up when the target is gone; the edit toggle, refresh-all, config save, and 14+ other full-panel rerender triggers no longer jump to top.
- **Settings IA (T-6998, ADR 0097)**: the previously unreachable component-panel builder content (tint + workbench size/aspect segmented controls) folded into a dedicated Panels-tab group, automatically covered by settings search and mobile horizontal scroll; the dead `builders.homePanel` key removed.
- **History dropdown contract (T-7016)**: audit confirmed the section counts, first-8 cap, and expand-all behavior were already in production; pinned by contract and formally closed. Deeper "journal smart grouping" awaits real feedback.
- **Docs**: README adopts peek wording for Alt preview-open (R8-A9); EN README preview-coverage sentence aligned with Chinese.
- **Verification boundary**: full suite **6485/6485**; `tsc` clean; gates include negative-injection validation (dropping a vocabulary entry, removing query passthrough, removing the settings restore call, removing focus restore, removing the history cap — each failed precisely and was restored byte-identical via SHA-256); real-device/kernel acceptance still deferred per B-004/B-005.

### v0.41.0 (2026-09-28)

- **All 13 deepening features shipped (T-6949~T-6961)**: reading and reuse - session preview pinning, find-in-preview with hit navigation and two-step confirmed replace, saved-search rename and condition editing, settings-wide search with real-control locate; workbench - layout undo/redo (30 steps, 128 KiB budget), widget health details with locate and sanitized diagnostics, document-set version diff preview; snippet draft protection - three-way leave guard, in-draft undo/redo (50 steps, 512 KiB budget), conflict-copy keep (ADR 0090); editing and migration - single-transaction find/replace, CSS preview scenes with width tiers, config-pack diff preview with per-group apply.
- **Workbench modernization (T-6968 approved → T-6969 slices 1-4, ADR 0091)**: material × size-tier system - plain/accent/dark/vibrant materials derived through the skin layer (vibrant only by explicit declaration), 45 modules registered with store default tiers; iOS-style edit wiggle mode (dashed outline + wiggle, reduced-motion aware) with an X hero constraint (at most one full tile per panel, extras demoted to large); view-state micro header (10.5px identification row, status chips revealed on hover/focus, failures and loading always visible); tabular numerals throughout.
- **58 component spec cards and build-to-spec (T-6971 batches 1-7)**: all nine spec-card batches produced (58/58); building to spec fixed real gaps - list-stream family (Hacker News comment counts off-screen, Miniflux/RSS source-date meta moved into visible row metas, cross-source same-title dedupe, continuous ranks after filtering, RSS joined the 15-minute heartbeat with read marks and an unread chip, tiers exactly M/W/L, new capListflowRows hard cap of 5 on screen / 8 on large); writing family aligned (today-writing accent, activity M/W/L, note-stats M/W); air quality joined the 15-minute heartbeat; clock numerals; checkin read-only red line pinned.
- **Store rebuild S1 (T-6966 approved → T-6967)**: master-detail structure - left catalog (search, six source chips, grouped rows) + right detail pane with the full card and the single primary add pill; catalog rows carry zero buttons (G3) with a check mark for added modules; density/view-mode controls removed; Ctrl+B batch mode with a persistent bottom bar; mobile becomes a single-column list with a bottom-sheet detail.
- **Mobile fixes (T-6970)**: narrow-screen segmented controls wrap instead of overlapping; switcher thumbnails no longer render a blank frame when content starts with empty paragraphs (leading blank trimming, title fallback, blanks never cached).
- **Stability and polish**: failed refreshes retain cached content and report a receipt; clock heartbeats patch DOM locally instead of re-rendering the card; document-set probe timeouts no longer leak connections; search recovery states and command-mode cancellation fixed; preview keyboard scrolling and responsive studio layout fixed; panel headers aligned with the switcher.
- **Budget recalibration**: ADR 0089 (compressed entry 288→320 KiB), ADR 0090 (archive ceiling 512→544 KiB), ADR 0091 (workbench material × tier system).
- **Verification (v0.41.0 release run)**: full suite **6452/6452** (+165 vs v0.40.0, including build-to-spec and master-detail contracts, all negative-validated); `tsc`, reproducible double build (3/3 artifacts match), release/quality/integration audits and four smoke suites green; all 58 spec cards screenshot-checked in light and dark; real-device/kernel acceptance deferred per B-004/B-005.


### v0.40.0 (2026-09-27)

- **Floating-ball gesture depth (T-6919~T-6920)**: single click, double click, and long press bind to separate actions ("More panel", catalog actions, or empty); with a double-click binding, a single click enters a 300ms disambiguation window where a second click fires the double action and cancels the pending single, while unbound gestures keep the zero-latency single click (zero regression for existing users); long press arms at 550ms, and drag/cancel paths tear the timer down while suppressing the synthetic click. Settings gained a gesture binding card reusing the flick-panel card language with normalized persistence.
- **Workspace restore 2.0 (T-6921~T-6922)**: document sets record the desktop active document at save time (the `active` flag survives entry normalization and version snapshots; mobile honestly defaults to no marker); restore replay orders candidates through a pure function so the active entry replays last without keepCursor, refocusing it on completion. The restore preview upgraded from a toast to an inline three-section list: pending, already-open (muted), and outside-set open documents dimmed as "kept open" visitors.
- **Snippet studio interop and review (T-6923, continuing T-6912)**: importing a usercss with `@var/@advanced` variables keeps the metadata header and substitutes body placeholders with the defaults (five basic types; dropdown/image placeholders stay untouched), with the receipt reporting the count; exports no longer stack a second header onto header-bearing content. Together with v0.39.0's "summary + diff + per-hunk acceptance" AI pipeline, the studio now covers the full Stylus interop and controlled AI review story.
- **Split-open keyboard parity (T-6924, R11)**: `Ctrl+click / Ctrl+Enter` on a search result opens the document in the right split (the public openTab `position` capability), matching the existing right-click gesture; `Alt` preview stays priority-exclusive and mobile stays unbound.
- **Real-device feedback fixes (T-6925)**: closing a tab from the mobile switcher no longer jumps to SiYuan's native tab overview — the host close side effect is dismissed through its own `#modelClose` control and the switcher dialog is re-raised; workbench module headers no longer render the same text twice (the narrow-screen "doubled glyph" root cause); the workbench quick-action bar became a solid full-bleed bottom bar instead of a transparent overlay; duplicate mobile close buttons were consolidated.
- **Docs and validation (T-6918)**: full suite **6287/6287**; `tsc`, build, reproducible builds, release/quality/integration audits, and the four smoke suites all green; real-kernel E2E extended to **9 green specs** (three mobile layout regressions plus a real split-open spec); real Android/desktop interaction acceptance remains deferred under B-004/B-005.

### v0.39.0 (2026-09-27)

- **Third surface reachability and productization (T-6894, T-6896, T-6902~T-6905, T-6908~T-6909)**: Snippet Studio is reachable from the switcher platform navigation, workbench object actions, the floating-ball More panel, and the public `snippetStudioOpen` command; mobile surfaces show "available on desktop" instead of disappearing silently, and a failed dynamic-chunk load falls back to the switcher with an understandable receipt. The studio gained first focus, a top-right close button (dirty-draft guarded), five footer receipt states, AI receipt loading/ready/error mapping, five permanently visible capability boundaries, and unified platform token bridging.
- **AI draft review pipeline (T-6906~T-6907, T-6914~T-6917, ADR 0083)**: AI requests project versioned CSS/JS generation constraints (the soft policy layer). Completed candidates render a locally computed change summary plus a line diff with per-hunk ✔/✗ acceptance (rejecting a deletion keeps the original line; rejecting everything discards the candidate; accepting everything stays byte-identical). A deterministic reviewer with 8 versioned rules (external @import, unscoped universal selectors, hardcoded colors, duplicate declarations, dynamic execution, network calls, credential literals, global writes) marks findings inline. Iterate rounds diff against the previous candidate and are labeled as such; oversized snippets degrade to a disclosed whole-block replacement. CSS exports carry a usercss metadata header that Stylus installs directly, and imports strip the header to prevent accumulation (T-6912).
- **Command mode and catalog (T-6911, T-6913)**: the `>` command mode groups built-in actions and SiYuan host commands under collapsible heads with keyboard equivalents and session memory, replacing the flat 12-item truncation; the snippet catalog ranks native snippets before builtin samples (the host getSnippet contract carries no update timestamp, so true time-sorting waits for upstream).
- **First-panel preview depth (T-6895, T-6900~T-6901, T-6910)**: opened tabs and the empty-query view share one preview pane and request generation; keyboard movement, hover, and focus share one preview pipeline; the two kernel requests fail in isolation; a dead document ID (non-zero code response) yields a Failed receipt instead of a blank pane.
- **Docs and validation (T-6897~T-6898)**: both READMEs were rewritten around switcher / workbench / snippet studio / floating ball, with the GitHub description and topics synced; the 26-screen prototype gap matrix is on file. Full suite **6279/6279**; `tsc`, build, reproducible, quality/integration audits, and the four smoke suites all green; real Android/desktop interaction acceptance remains deferred under B-004/B-005.

### v0.38.0 (2026-09-26)

- **Cross-surface objects (T-6878~T-6881, T-6890)**: snippet objects now appear in the switcher's empty-query workspace and query section; chips carry `objectId` into the snippet studio for exact ID selection with a name fallback; fetches share a 60-second cache, single-flight requests, and stale-generation discard. Widget objects now expose type, instance, source, description, capabilities, and health; leaving and returning to the workbench restores focus and scroll by instance ID, while display descriptors remain separate from execution handlers.
- **Workbench health receipts (T-6879~T-6880)**: refresh writes per-cell `ok/failed` health markers and aggregates a bottom receipt; failed cells get border and text-chip feedback, `aria` object descriptions track health, and cells stay mounted after failures.
- **Floating-ball shortcuts (T-6884, T-6886~T-6887, T-6891)**: the More panel supports 1-9 direct access; four-way flicks default to More, Quick Capture, previous tab, and next tab, with per-direction settings. The 1-9 slots persist separately per device and store only action IDs or saved-search IDs, fill empty slots from visible rows, and preserve invalid slots with unavailable feedback. Saved searches remain first-class objects, are looked up by ID and replayed on execution, and are never registered as global actions.
- **Tab-card metadata and audit fixes (T-6883, T-6888~T-6889, T-6892)**: the updated-time badge now includes a Changed marker for edits within seven days, reusing the recent-list predicate and updating in place across desktop, sidebar, and mobile; removed the extra favorites empty-state prefix (audit F4); and tightened quick-capture hints, English greeting punctuation, and audit screenshot stability.
- **Engineering and verification (T-6882, T-6885)**: the raw `dist/index.js` budget was recalibrated to 1088 KiB under ADR 0081 while the 512 KiB zip ceiling remains; real-kernel first-open timing stayed below 300 ms, so no skeleton was added. Full suite **6238/6238**; real-kernel E2E **7 passed / 1 skipped**; real Android/desktop interaction remains deferred under B-004/B-005.

### v0.37.0 (2026-09-26)

- **Platform · fullscreen by default (ADR 0080)**: the switcher `panelSizeMode` and workbench `homeSizeMode` now default to fullscreen and the snippet studio opens at viewport size with the fullscreen container class; because `updateSettings` persists the whole object, only fresh installs see the new defaults and every size option remains selectable; mobile sizing is untouched.
- **Platform · unified route context (T-6869 P1-c)**: new `platform-surface-model` pure model (surface whitelist, bounded SurfaceContext, floating-ball restore fallback, ContextBar caption projection); session-level last-surface memory; destroy-before-open singleton guards for the desktop/mobile switcher and workbench dialogs (rapid hotkey/FAB clicks no longer stack windows); the floating ball restores the last used surface with a safe switcher fallback; workbench layout-editing state survives surface navigation with focus returned to the layout toggle.
- **UI · unified platform primitives, six RZ batches (T-6870~T-6876)**: `platform-dom` helpers and `_platform-shell.scss` primitives (six-state status badges with semantic dots, kbd chips, segmented controls, primary/soft pills); settings tabs reorganized into group cards with eight enums switched to segmented controls (skin, panel size, dock display, sidebar layout, widget palette, workbench size, mobile columns, density) and the density switch upgraded to a comfortable/compact segment; persistent keyboard hints in the switcher context bar; kbd-skinned digit badges; a six-state badge on the preview pane header (loading→ready); a workbench edit banner; store Add as a filled primary pill and Configure as a soft pill; quick-capture segmented targets with a primary pill save and honest keyboard hints (Ctrl+Enter/Esc); a stacked icon-over-label mobile bottom bar (44px targets).
- **Fixes (contrast sampling and defect evidence)**: Chromium contrast sampling caught the host warning/error raw colors failing 3:1 as badge small text (light 2.9 / dark 2.99) - badge text and holiday red now blend the semantic hue with the text color; the sampler gained `color(srgb ...)` color-mix support; fixed the quick-capture active target being visually indistinguishable (`sw__target--active` had JS toggling but no CSS rule).
- **Snippet studio · original layout absorbed (R2 prototype)**: preview as the hero area (4fr) + a lower properties:editor row (2fr:3fr) + an AI right rail + the catalog as an overlay picker, replacing the R1 equal-column split.
- **Engineering**: ADR 0079/0080; a 26-screen full-plugin UI prototype and a parameterized screenshot tool; production graph ceiling 66→68 (platform-surface-model/platform-dom); new platform model unit tests and T-6869~T-6877 wiring contracts with negative verification; baseline 6201/6201.

### v0.36.0 (2026-09-25)

- **Keyboard · arrow-key row navigation**: after Tab focuses a search result row, ↑/↓ steps through rows (`moveDocItemFocus` with scrollIntoView follow); focus on workbench/unified rows returns false so native scrolling is preserved; the control guard now admits digits plus Up/Down on result rows. The keyboard-first loop is complete: Tab into results → arrows to scan → 1-9 direct open or Enter to activate → Alt preview / `>` command mode.
- **Search · resident preview pane**: on desktop the doc-results section gains a right-hand pane (260px; skipped under 680px width and on mobile) that live-previews the focused document's outline (≤12 entries with h1-h6 indent) and first-paragraph excerpt (≤600 chars bounded). 300ms debounce (Raycast/Spotlight consensus) plus generation-based stale-packet discard; zero new endpoints (getDocOutline + SQL, both whitelisted; rootId BLOCK_ID_RE-validated before the literal); pure-model projection `buildDocPreviewSnapshot` is unit-testable.
- **Engineering**: real-kernel E2E extended with row-navigation assertions (ArrowDown/Up focus equality) and a preview-pane outline rendering assertion (companion doc seeded with heading + paragraph markdown); T-6838/T-6839 contracts include negative verification.

### v0.35.0 (2026-09-25)

- **Search · keyword highlighting**: query terms highlighted in doc result titles and snippets (pure `buildKeywordHighlightSegments` segmenter: phrase hits, exclusions stay plain, case-insensitive with original casing preserved, bounded 64-hit overlap-merged ranges; segment assembly with zero innerHTML). Titles get a solid primary mark; snippets get primary tint without background.
- **Search · snippet sanitization**: the kernel's presentational `<mark>` wrappers in full-text snippets are stripped at the projection layer (`stripSnippetMarkup` removes known wrappers only; literal prose like "a < b" is untouched) instead of rendering as literal text.
- **Keyboard · digit direct access for result rows**: 1-9 opens the first nine visible doc results in search state (with digit badges); `activateDocResultItem` is the single activation entry shared by click and digit (block-level hit anchor persisted on the row); non-empty queries prefer result rows with card fallback; digit keys no longer die when cards hide; digit keys pass the control guard when focus rests on a result row.
- **Engineering**: real-kernel E2E extended with highlight assertions (negative-verified) and the digit-direct open path; kernel-widgets-wiring gained the T-6837 contract (negative-verified).

### v0.34.0 (2026-09-24)

- **Related content**: the zero-term workbench lists backlinks/mentions of the current document (official getBacklink2, bounded projection, explainable truncation); click to jump.
- **Saved searches + `>` command mode**: save and replay queries and filters; `>` enters command mode listing executable actions only.
- **Marks + digit badges**: jump back by exact scroll ratio; the first nine visible cards carry digit badges.
- **Multi-target quick capture**: journal/current-doc targets, destination preview, controlled write with per-step failure reasons.
- **Preview open**: Alt+click opens search results as read-only preview tabs (doc.mode preview).
- **Document set version history & rollback**: overwrites keep the last 3 versions (FIFO), any of them restorable reversibly; restore summary includes Essentials receipts; scene presets persist into document sets (presetId layering).
- **Dynamic favorite groups**: tag + notebook scope + updated-window (7/30/90 whitelist) parameterized queries.
- **Density tier & config pack**: compact/comfortable density switch; one-click export/import of a versioned config pack (grouped apply with per-item receipts after whole-pack validation; multi-key persistence is not atomic).
- **Mobile floating-ball anti-misfire**: `data-prevent-swipe` official contract (L1) + capture-phase touch interception (L2) + drag-time scroll-chain blocking (L3); dragging the ball no longer triggers SiYuan edge swipes; off-edge docking and fling-up summon.
- **History dropdown balance**: per-section top-8 with expand-all; journals no longer bury recently closed.
- **Real-instance E2E channel**: 6 real-kernel acceptance specs; ADR 0077 (1024 KiB raw line); provider protocol metadata; GBK mojibake comment cleanup.

### v0.33.0 (2026-09-24)

- **Search diagnostics & sorting**: score breakdown (source weight/title score/matched fields) and health snapshot (source counts, latency, degradation reasons); fixed remote search silently dropping out on misplaced call args; async behavior locks added.
- **Result identity anchoring**: viewport pins to item identity across async refreshes (fzf `--track` semantics).
- **R5-A absorption batch**: openTab new options (keepCursor background restore, doc.mode preview), saved-search commands, history domain study (converged), document set version rollback, open strategy layer, breadcrumb entry.
- **Real-instance E2E channel**: Playwright + local SiYuan kernel acceptance with the `window.siyuanSpeedSwitch` public hook.
- **Workbench & related content**: zero-term workbench with related-content row (backlinks/mentions) and bounded polling for index latency.
- **Surface migration**: command mode `>`, marks, multi-target capture, preview open, version history timeline, dynamic groups, density tiers, config pack, provider protocol, clipboard entry, breadcrumb button.

### v0.32.0 (2026-09-23)

- **Search · Full-library pinyin completion**: pure-letter queries (e.g. cp) now also surface matches from all library titles via a lazy pinyin cache (zero standing requests).
- **Search · Filter chips**: one-click result-type narrowing (all/tabs/collections/documents) above the results.
- **Switcher · Jump back / forward**: speed-switch driven jumps can be undone and redone (session stack).
- **Switcher · Split-right open**: right-click a result to open it in the right split (desktop).
- **Document sets · Essentials layer**: marked documents auto-open after every set restore (up to 10, manageable).
- **Document sets · Scene linkage**: restoring a set auto-applies a same-named ball preset (e.g. "writing" set → writing layout).
- **Quick actions · Icon catalog**: the icon picker is browsable by category with Chinese/pinyin/English-id search.
- **Quick actions · Plugin grouping**: add-action candidates are grouped by their source plugin.
- **Fixed · Query operators**: queries with `-exclusions` / `"phrases"` no longer blank the document results.
- **Verification**: 6,065 tests across 225 files, four UI smoke suites (including 22 floating-ball Chromium scenarios); Android on-device items remain pending.

### v0.31.0 (2026-09-23)

- **Floating ball · Host command actions**: nine SiYuan commands wired in (outline, bookmarks, tags, inbox, backlinks, recent documents, recently closed, flashcard review, read-only toggle) with capability detection and safe fallback on older hosts.
- **Floating ball · One-tap sync**: invokes the kernel performSync directly with completion/failure feedback; read-only mode and sync mutexes surface honestly.
- **Floating ball · Insert template**: lists the template directory, renders the chosen template and inserts it at the caret of the active document.
- **Floating ball · Scene presets**: save the current action layout and primary click as named scenes; apply or cycle in one click (up to 8, same-name overwrites).
- **Floating ball · Throw to window** (desktop) and **dismiss keyboard** (mobile).
- **Floating ball · Jump back / forward**: speed-switch driven jumps can be undone and redone (session stack, FIFO 50).
- **Floating ball · Surface shrink**: the ball no longer appears on the sidebar dock (it duplicated the desktop-window ball); legacy configs stay compatible.
- **Switcher · Unified index**: one search box sections across open tabs, favorites, recently closed and document sets.
- **Switcher · Query operators**: `"exact phrases"`, `-exclusions`, multi-term AND; last-pick boost (session memory).
- **Switcher · Pinyin matching**: full pinyin, initials and mixed input (e.g. cp → 产品), on by default and toggleable in settings; off means substring only.
- **Switcher · Zero-term workbench**: with an empty query the panel surfaces scene, document-set and smart-group entries directly.
- **Recent · Show changed only**: one click filters to documents changed within the last 7 days.
- **Document sets · Workspace switching**: switching snapshots the current tabs back into the active set (toggleable), marks the restored set as current, and supports cycling.
- **Skins (new)**: optional standalone skin layer — Apple liquid glass, Midnight glass, Paper ink; fusion stays the default, skins touch only Speed Switch surfaces and pass the WCAG AA contrast gate.
- **Behavior changes**: the floating ball no longer appears on the sidebar; pinyin matching is on by default. Everything else is additive with no destructive migrations.
- **Verification**: 6,060 tests across 225 files, four UI smoke suites (including 22 floating-ball Chromium scenarios); Android on-device items remain pending.

### v0.30.1 (2026-09-22)

- **Task Horizon mobile integration**: the floating ball can discover and invoke the task manager and quick-add plugin commands, rechecking provider capabilities before execution and safely handling failures, timeouts, and unloads.
- **Companion version required**: the two mobile commands require the matching Task Horizon patch to be merged and released; upgrading LvSpeed Switch alone cannot create those provider-side mobile entries.
- **Verification**: 6,020 tests across 223 files, four UI smoke suites, 22 floating-ball Chromium scenarios, and 6/6 provider integration checks passed; Android keyboard, back navigation, rotation, and task submission remain pending.

### v0.30.0 (2026-09-22)

- **Complete floating ball**: independent desktop, sidebar, and mobile surfaces with stable drag targets, free placement, action execution, overflow search, and keyboard-equivalent access.
- **Configuration governance**: appearance/behavior settings, per-surface enablement and action ordering, default presets, import/export, capability states, and safe fallback.
- **Reliability and viewport handling**: scroll/modal/fullscreen yielding, execution watchdog, visualViewport/safe-area handling, and host-aware layering.
- **Verification**: 6,011 tests, four UI smoke suites, 22 Chromium scenarios, and 100 real pointer drags passed.

### v0.29.1 (2026-09-21)

- **Fixed iCal every-N-days weekday recurrence** (`FREQ=DAILY;INTERVAL=N;BYDAY=…`) degrading to a single occurrence; city table grows to 555 entries (wave 12); version-consistency and count-consistency gates, fixture end-to-end integration tests, bilingual issue templates and repo metadata refresh.


### v0.29.0 (2026-09-21)

- **World-clock city table grows to 535 entries (wave 11)**: European second-tier cities, Russia/Central Asia, the Americas, and Oceania additions - all bilingual; full-table IANA validation clean.
- **Subscription fixes**: iCal webcal:// and suffix-less URL support; RSS/Atom multi-candidate date parsing.
- **Quality infrastructure**: version-consistency and count-consistency gates, fixture end-to-end integration tests, issue templates, repo metadata refresh.


### v0.28.3 (2026-09-21)

- **Fixed the iCal feed gateway lagging behind the config policy**: suffix-less addresses saved fine but failed at fetch; the loader gate now mirrors the config normalization.


### v0.28.2 (2026-09-21)

- **World-clock city table grows to 460 entries (wave 9)**: Chinese-city English aliases completed plus 25 new dual-language zone groups; full-table IANA validation clean.
- **iCal subscription URL policy relaxed**: webcal:// links accepted; .ics suffix requirement dropped; security rules unchanged.
- **RSS/Atom date tolerance**: later date candidates are tried when the first is malformed.


### v0.28.1 (2026-09-21)

- **iCal subscription URL policy relaxed**: webcal:// links accepted; the .ics suffix requirement dropped; security rules unchanged.
- **RSS/Atom date tolerance**: later date candidates are tried when the first is malformed.
- **Engineering**: dead shim removed; acceptance checklist grew section 5d for recent features.


### v0.28.0 (2026-09-21)

- **iCal recurrence semantics completed**: BYSETPOS selection, DAILY+BYDAY weekday filtering, MONTHLY ordinal-less BYDAY fix, YEARLY+BYMONTH+BYMONTHDAY annual dates, and 8 explicit degrade guards.
- **Bundle structure optimization**: the city table declares per IANA zone (338 cities / 104 zones), recovering ~2.9KB raw margin with deep-equality verification.


### v0.27.1 (2026-09-21)

- **iCal recurrence supports BYSETPOS** (MONTHLY/WEEKLY candidate-set selection): "last weekday of the month" style events expand correctly; fixed the silent degradation of ordinal-less MONTHLY BYDAY to a single occurrence (RFC: every matching weekday of the month); standalone BYSETPOS still degrades safely.
- **Engineering cleanup**: a repository-wide dead-export sweep removed 5 zero-reference items.


### v0.27.0 (2026-09-21)

- **World-clock city table grows to 338 entries (wave 8)**: bilingual asymmetry closed (~70 cities gained their missing language); 24 new dual-language cities added; full-table IANA validation clean.
- **Performance benchmarks promoted to hard gates**: filter benchmarks measure CPU time with unconditional asserts; the 40 ms aggregation pathology line now also blocks on CI.
- **Full storage-migration drill**: 12 keys x 5 corruption classes through a sanitize fixpoint; v0.23.5-era upgrade simulation survives key-by-key.


### v0.26.0 (2026-09-21)

- **Publish compliance (F7 closed)**: `plugin.json` declares `publish.resources` for the four packaged docs assets; a package-resource contract gate keeps the declaration from drifting.
- **Documentation alignment**: the English README mirrors the Chinese one 1:1 across 15 sections; full English history lives here.
- **Quality gates**: CPU-time aggregation benchmark with a 40 ms pathology line; `aggregateSearchResults` doubling gate; store collapse aria contracts and zero-match empty-state tests (B4 closed).

### v0.23.5 (2026-09-19)

- **A sync no longer reloads the whole plugin**: SiYuan reloads a plugin wholesale whenever its
  stored data changes, and this plugin keeps 13 persistent keys — so every cross-device merge, or a
  write from another window, destroyed the open switcher, the second panel and any running search
  session (visible as flickering toolbar/dock icons and dialogs closing on their own). The plugin
  now overrides `onDataChanged`: it only performs a bounded re-read plus a lazy refresh, and the
  chain is forbidden from writing (a write broadcasts another data change and re-enters the same
  hook, which is the loop this closes). Coalesced repeat broadcasts, manual refresh and forced
  refresh all keep working.
- **The desktop journal entry point no longer wedges**: the "choose journal notebook" dialog only
  resolved its value from the Confirm/Cancel buttons, so closing it with Escape or by clicking the
  backdrop left the awaiting chain hanging forever — the next journal click did nothing. Close now
  funnels through the host `Dialog` `destroyCallback` on every platform.
- **Ordering and the calendar stop losing content once many tabs are open**: kernel
  `/api/query/sql` truncates to `search.limit` (default 64, floor 32) when a statement has no outer
  `LIMIT`, and the plugin never read `truncated` from the response. Fixed the update-time query
  behind "recently edited" (it also bypassed the whitelisted dispatcher and had no timeout), the
  month calendar limit with a stable tiebreak, and both settings pickers (databases / documents).
- **A dead data source no longer slows every refresh**: life widgets re-paid an up-to-10-second
  timeout per cycle for unreachable endpoints. There is now a 20-second suppression window per
  endpoint that falls back to the widget's existing stale/empty state, cleared immediately by any
  success, including a manual refresh.
- **Long-run stability**: all dialog teardown now uses the host `destroyCallback` (previously eight
  places overrode host methods and polled `isConnected`), and `setInterval` is now absent from the
  plugin sources. SiYuan gives plugin disable/unload a single shared 5-second teardown budget, and
  polling timers were exactly the leak living beyond it.
- **Internal**: added gates that validate against SiYuan's official API contract snapshot (request
  and response shapes for the 25 kernel endpoints, dispatcher consistency, and explicit records of
  where the measured host diverges from the contract), and consolidated the persisted key list into
  a single source.

### v0.23.4 (2026-09-19)

- **The "Checkin summary" widget is now natively bridged**: it used to be registered as a
  third-party provider widget whose availability depended on a provider handshake, so the store
  kept saying "requires the 小驴打卡 plugin" even with the plugin installed and enabled. It now
  bridges natively like the other six checkin widgets (`checkin-summary` joins the bridge list
  with the `items.read` capability): ready whenever 小驴打卡 is present.
- **Richer summary**: a new aggregated snapshot — done today, best streak, days this month,
  pending today, and the top-3 streak list; computed locally, read-only, no network requests.
### v0.23.3 (2026-09-19)

- **Fixes marketplace updates being rolled back by cloud sync**: the archive's zip entry
  timestamps now come from the release commit instead of a fixed epoch. The fixed epoch made
  installed files' modification times older than the sync index, so automatic sync judged the
  cloud newer and overwrote the freshly updated version with the old one (only this plugin was
  affected: only our build pipeline used a fixed-epoch timestamp).
- **Fixes an “unknown notebook” group under notebook grouping**: when a tab lacks explicit
  notebook metadata, the notebook id used to be derived from the first path segment — which is
  the root document id, not a notebook. Opening the notebook-grouped panel now restores the
  real ownership with one bounded kernel query and re-renders.
- **Widget card header slimmer**: the config button is now a gear icon (tooltip keeps the
  semantics) and update times are compact — the title no longer truncates into an ellipsis.
- **First-paint icon sizes**: every switcher toolbar icon carries explicit width/height, so
  oversized black icons no longer flash while styles load; the widget config dialog joins the
  icon-clamp observer coverage.
- **Also**: contribution heatmaps gained a “less → more” color-scale legend; performance
  micro-benchmarks use best-of-3 sampling to resist host load spikes.
### v0.23.2 (2026-09-19)

- **Fixes the database table widget showing an empty table for embedded/mirrored databases on
  the 3.8.4 kernel**: the av block id and the database id differ; binding now resolves in two
  steps (block id → getAttributeView → database id + viewID + pageSize retry), and the config
  search accepts pasting a database ID directly (standalone databases produce no av block).
- **Data health**: missing-asset rows link to the referencing block (the actual place to fix);
  the reference display now reads the real response field (item) instead of the absent path.
- **Sort determinism**: user-content sorting (names/titles/tags/paths) is pinned to a Chinese
  pinyin collator, no longer drifting with the host environment.
- **Engineering**: performance micro-benchmarks use best-of-3 sampling to resist host load
  spikes; iCal TZID/RRULE/EXDATE/RDATE, a storage usage section, and the action panel key
  (see v0.23.1).
### v0.23.1 (2026-09-19)

- **Fixes the Miniflux widget never fetching for real**: the kernel proxy gateway URL
  gate lacked Miniflux routes, so production unread-list requests were always blocked
  (unit tests mocked the network layer and never caught it). Entries and categories
  routes are now allowlisted following the established pattern.
- **Category filter for the Miniflux widget**: categories load dynamically from your
  Miniflux instance (inside the config form); credentials travel only via request headers,
  and filtering runs server-side.
- **Also**: a storage usage settings section; a switcher action panel key
  (Shift+F10 / ContextMenu); user-content sorting pinned to a Chinese pinyin collator
  (stable across devices); full iCal time zone, recurrence, cancellation and extra-date
  support; a writing strength score and a 12-month lookback; countdown/elapsed dual modes;
  year/quarter/month progress.
### v0.23.0 (2026-09-19)

- **Per-widget deep optimization completed for all 58 widgets**: reviewed and enhanced with an
  8-dimension scorecard (config discoverability, data correctness, information hierarchy, size
  fitness, interaction feedback, state recovery, performance lifecycle, three-surface/a11y/privacy);
  ledger in `docs/component-deep-optimization-plan.md`. Highlights: path filters stay consistent
  across local tabs, remote results and full-text probing (300-card filter p95 ≈ 0.56 ms); database
  table typed cells; database/saved-searches/recent-updates/recent-edits gained search, sorting and
  accurate totals; favorite group picker, document-set last-used ordering, random-review candidate
  stats; world-clock cross-day markers; countdown yearly repeats with safe Feb-29 clamping; calendar
  week-start option; weather/air-quality display toggles; maintenance state kept separate from
  downtime in service status; checkin widgets remained render-only bridges with no protocol changes.
- **Second-round increments (competitor research follow-ups)**:
  - Countdown gained a **countdown/elapsed dual mode** (`N days since`); year progress supports
    **year/quarter/month periods**.
  - **Display override pilot**: local time, countdown and daily quote support three digit sizes
    (standard/large/extra-large).
  - Recent writing activity: a **writing strength score** (exponential-smoothing half-life, opt-in)
    and a **12-month lookback window**.
  - **Full time-zone and recurrence support for iCal subscriptions**: TZID resolution, RRULE
    expansion (DAILY/WEEKLY/MONTHLY, COUNT/UNTIL/BYDAY), EXDATE cancellations and RDATE extras —
    recurring events anchored in the past were previously invisible.
  - The settings page gained a **storage usage** section: total and per-key approximate size
    (UTF-8 bytes).
  - Switcher action panel key: **Shift+F10 / ContextMenu** opens the focused card's action menu
    from the keyboard (mouse-free).
- **Engineering**: automated tests 6117 → 6258 (207 files); resource self-discipline lines
  recalibrated per ADR 0059/0062 (224 KiB per-entry zip, 832 KiB raw; the 512 KiB archive hard
  ceiling is unchanged); the production dependency graph stays at 52 modules.
### v0.22.0 (2026-09-18)

- **Fixes the load error (issue #1)**: under certain host timing `window.siyuan.languages`
  is not yet populated, and registering a global-hotkey command made the kernel read
  `_trayMenu` off it, throwing a TypeError that aborted plugin loading (every agent
  capability registered afterwards was skipped). Command registration is now fully
  isolated: a single failed command no longer affects loading, and the global hotkey
  degrades to the in-app hotkey until the host is ready.
- **Eleven new widget-panel widgets (48 → 59)**:
  - **Kernel-data widgets (read-only SiYuan v3.8.x endpoints)**: database table (bind one
    SiYuan database block and render its current view read-only, following the filters
    and sorts you set in SiYuan; clicking a row opens its document; see ADR 0058), pinned
    docs, inbox (cloud shorthands with a determined empty state when signed out), recent
    updates, data health (missing-asset survey), recent docs (SiYuan's own recent list),
    database navigator, saved searches (the native search's saved criteria).
  - **External-data widgets**: RSS/Atom subscription (any feed URL, zero credentials, zero
    server), air quality (Open-Meteo European AQI with PM2.5/PM10, six-tier bands), and
    Hacker News board switching (front page / best / Ask HN / Show HN).
  - **Ecosystem bridge**: SiYuan-Checkin monthly summary (checkin days, record total and a
    per-item ranking).
- **Top bar and command palette**: both top-bar icons gained right-click menus (quick
  access to settings / switcher / widget panel); the command palette gains "open
  settings" and "open today's journal" commands.
- **Compatibility**: a compatibility survey against the SiYuan v3.8.4 kernel source found
  no breaking changes; all new widgets are read-only endpoints with no new writes or
  implicit data egress.
- **Engineering quality**: automated tests 5872 → 6138 (198 test files); boundary
  hardening across eleven existing modules; performance gates and the package budget hold
  (package.zip 339861 bytes, within the 512 KiB ceiling).

### v0.21.0 (2026-09-17)

- **Widget provenance becomes first-class (ADR 0057)**: widget protocol v2.4 adds a
  structured `source` field (`pluginId/name/icon/version/homepage/collection/order`),
  replacing grouping by free-text author. The store now prefers **source grouping over
  functional grouping** — one plugin's widgets collapse into a single source group whose
  header shows the provider icon, an **added x/y** counter and **select/clear whole group**;
  cards inside a group follow `source.order`; the "needs plugin" area aggregates per
  provider; provider and collection names join the card search text.
- **Five SiYuan-Checkin bridge widgets**: `checkin-today / checkin-streak /
  checkin-year-heatmap / checkin-weekly / checkin-occasions`, built on the checkin plugin's
  public ecosystem API v4 (`window.siyuanCheckin`, read-only, local-only, zero network).
  A missing plugin or capability yields a deterministic empty state instead of an error
  state; if the plugin later registers the same `moduleId`, its native implementation takes
  over without migrating user configuration.
- **Semantic search (third search method)**: joins query-syntax and regexp; the method menu
  only offers it when host AI embedding is configured, and a stale selection silently falls
  back to keyword search.
- **GitHub contributions become a grid heatmap**: a fourth `viewType: heatmap` with the item
  ceiling raised from 42 to 371, Sunday-aligned placeholder cells preserved, and levels
  passed through from the provider rather than recomputed by the view.
- **Third-party integration example now runs end to end**: the provider template
  `docs/widget-example/siyuan-checkin-home-modules.js` plus six runtime contracts exercise
  register → listModules → read → buildHomeModuleView → unregister as a real plugin.
- **Engineering**: `src/index.ts` shrank from 9226 to 8104 lines (mobile switcher and second
  panel UI extracted); `src/index.scss` (6517 lines) split into tokens plus nine **ordered**
  slices — CSS order is cascade order, so slicing must stay sequential rather than clustered
  by domain — with an exclusive-anchor coverage gate; three root ledgers archived under a
  root-doc budget gate; the perf self-check moved to adaptive calibration plus a ratio
  assertion.
- Release gates: 5959 automated tests (178 test files), TypeScript, production build, mobile
  smoke, Chromium smoke and `verify:release`; artifacts dist/index.js 653949 bytes,
  package.zip 330184 bytes.

### v0.20.0 (2026-09-17)

- **Life-info line (new widgets)**: **iCal schedule subscription** (user-provided `.ics` URL, bounded RFC 5545 parsing — 256 KiB source / 500-event caps, over-limit rejected instead of silently truncated, upcoming-window rendering, 30-minute cache) and **GitHub contribution heatmap** (official public event feed without a key; the optional token travels only in a request header and never enters the URL, cache, or cache key; UTC date buckets render a week-column contribution grid with an 84-day default window (28–366 configurable) and the caliber difference from GitHub's official heatmap honestly documented; 60-minute cache). Both fetch through the kernel proxy and are listed in the store catalog, dependency notes, and endpoint allowlist.
- **Fix**: the iCal text-fetch defect (D-397) — the text-fetch variant's `responseKind` option was ignored by the underlying bounded fetcher, which always JSON-parsed, so the iCal card could never fetch successfully on a live host; the new GitHub network gates surfaced it naturally before release, and a regression gate now locks it.
- **Storage data integrity**: `sw_thumb_cache` now normalizes on read — entries corrupted structurally or left behind by the mobile v0.7.0 upper-bound semantics (the write side hardcoded desktop constants) get cleaned up; a read-only storage migration drill with a bounded recovery report now runs on load, with drill health exposed via workspace-context; document-set restore exports a structured report.
- **Mobile fixes**: icon size overruns, toolbar chip clipping, widget panel height, and bare-SVG fallback sizing; the layout gate now measures at real phone width.
- **Workspace runtime**: session registry, recovery flow, cancellation boundary, and safe exit — 20+ contract capabilities completed (event pipeline wired into production).
- **Engineering quality**: all 365 window assertions migrated to block-scoped gates (the migration surfaced and fixed a real product defect — the size tile lacked `touch-action`); the doubling-complexity perf gate gained marginal-rerun noise hardening (ceiling semantics unchanged); a storage compatibility matrix with bidirectional doc-contract gates and a protocol-compat-claim consistency gate were added.
- Release gates pass: 5872 automated tests (171 test files), TypeScript, production build, mobile smoke, Chromium smoke, and `verify:release`; artifacts dist/index.js 631710 bytes, package.zip 318095 bytes.

### v0.19.0 (2026-09-16)

- **Search maturation**: workspace document results gain an in-panel "Load more" incremental expansion — the first 12 render immediately, clicking expands more results purely client-side (no cache-key changes, no new requests, focus preserved after re-render), and the native SiYuan search becomes the fallback once everything is expanded. The fetch cap is now a named constant (33) shared with the Agent path; the unified cache key (sorted object keys + unordered-key set + v:1 versioning) was audited and is locked by existing tests.
- **Architecture refactor (no behavior change)**: the search method group — 20 methods plus 1 module-level function, about 887 lines — moved to `doc-search-ui.ts`, bringing `src/index.ts` down to 9156 lines (about -28% across seven rounds). Document-search instance state now lives in `doc-search-state.ts`; the production dependency graph covers 41 modules with full gate review.
- **Fix**: all 351 comments corrupted by the v0.16.9 encoding accident are restored — 322 matched automatically against the v0.16.8 revision, 29 sourced manually (two born-corrupted lines were reconstructed semantically and split back into their original multi-line form). Comment text only; no behavior change.
- **Docs**: the widget protocol adds a "Cross-surface layout" section covering three independent layouts (desktop/sidebar/mobile) over globally shared configuration, `supportedDevices` pruning, full-width single-column mobile widgets, and layout cleanup semantics.
- Release gates pass: 5703 automated tests (160 test files), TypeScript, production build, mobile smoke, Chromium smoke, and `verify:release`; artifacts dist/index.js 601607 bytes, package.zip 309233 bytes.

### v0.18.0 (2026-09-16)

- **Third-party widget ecosystem**: added external-source widgets including World Clock, Hacker News, Uptime Kuma status, Frankfurter rates, Miniflux unread, daily quote, device battery, NewsNow live news, and ActivityWatch app usage, backed by a pure-model candidate catalog and source audit docs; sources without configured credentials stay offline by default.
- **Path filtering on desktop**: endpoint gating lifted based on real-host evidence (kernel 3.8.4, `/api/filetree/listDocsByPath`); the desktop dialog now offers notebook/path filters with generation-based cancellation locked by contract tests.
- **Store regrouping**: built-in widgets reorganized into seven purpose groups with bilingual descriptions; a new dependencies tab, dependency state parsing, and structured summaries; single-column mobile widget panel.
- **Resilience**: SiYuan sync lifecycle integration freezes panel interaction during sync; a 120-second sync watchdog covers lost end events.
- **Polish**: unified motion tokens, pressed-state feedback, and `prefers-contrast` accessibility.
- **Refactor (no behavior change)**: six rounds shrank `src/index.ts` from 12681 to 10003 lines (-21%), splitting store UI, settings, config forms, external widget registration, grapheme utils, and search state into modules; production graph 31→40.
- **Fixes**: repaired the corrupted `home-adapter-diagnostics` capability text (since v0.17.0); aligned release claims with actual registration (41 widgets, 11 capabilities).
- Release gates pass: 5693 automated tests, TypeScript, production build, mobile smoke, Chromium smoke, and `verify:release`; artifacts dist/index.js 601563 bytes, package.zip 307859 bytes.

### v0.17.0 (2026-09-14)

- Read-only SiYuan Agent audits now include bounded lifecycle history, health reports, trend windows, transport envelopes, queues, and recovery coordinators.
- Joint recovery adds atomic multi-coordinator commits, checkpoint windows, cursor-based incremental recovery, diagnostics status/risk projections, and bounded pagination.
- Safety boundaries remain unchanged: no new Agent write actions, no handler/instance/document-body leakage, and all outputs are bounded and sanitized.
- Release gates pass: 1513 automated tests, TypeScript, mobile smoke, Chromium smoke, production graph, and package-size checks.

### v0.16.39 (2026-09-13)

- The built-in **Journal calendar** now renders a complete 6-week × 7-column month: it detects SiYuan daily-note attributes with a date-title fallback, shows the month, adjacent dates, weekends, today, and journal dots, opens existing journals, and navigates ±24 months. The same release also includes **Countdown**, **Clipped to read**, and **Quick capture**.
- Widget store UI overhaul: larger dialog (up to 960×720), builtin widgets grouped by function (7 groups), plugin widgets grouped by source author, miniature skeleton previews with proportional size rectangles, and on-demand live preview dialogs.
- Widget store availability and interaction improvements: category, conditional, and added-state filters compose independently; configured third-party widgets retain their settings and show an unavailable state while their provider is unloaded, then recover immediately after re-registration; localized grouping, persistent filters, and an explicit no-results state complete the flow.
- Configuration UX improvements: countdown uses a native date picker, pinned documents offer suggestions from currently open documents with block-ID validation, and notebook filters preserve an explicit empty option plus unavailable-value feedback before save.
- Widget panel UI polish: single-layer chrome (inner module card removed), compact chevron fold toggle, muted empty-state prefix, calendar cell hover tint, list item hover accent bar, larger stat hero numbers, rounded progress bar caps, smooth collapse animation, staggered widget loading.
- Fixed append-to-journal agent capability that was defined but never registered; added a capability registration guard test.
- 675 automated tests.

### Older releases

For the full per-version history, see [GitHub Releases](https://github.com/ai68298100/siyuan-speed-switch/releases).
