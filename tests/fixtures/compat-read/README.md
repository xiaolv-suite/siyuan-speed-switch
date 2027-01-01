# compat-read 历史快照 fixtures（真实旧格式，来源可追溯）

本目录供 `tests/compat-read-gate.test.cjs` 与生产加载器兼容读测试使用。所有 fixture 均由仓内 git 历史/tag 中的真实旧源码生成，未手工捏造字段；来源 commit/tag 如下。

## 基线

- 当前基线：`main` = `ce838049a89be770455d14e8bf5f4bfa63f0a7fd`（`feat/2701-compat-read` 基于此提交）。
- 当前各 schema 版本号：floating-ball settings `schemaVersion = 1`、config pack `schemaVersion = 1`、document sets `schemaVersion = 1`。

## 历史版本 / N-1 / N-2 事实核查

### floating-ball settings（`src/floating-ball-settings-model.ts`）

- 当前版本 v1；N-1 = v0，接入门禁 `compatVersions = [0]` + `migrateFloatingBallSettingsV0ToV1`。
- 真实的已发布 v0 导出格式是**裸 quick-action 数组**：`v0.29.0` 的 `src/settings-sections.ts` 导出快捷动作时直接 `JSON.stringify(this.getQuickActions(), null, 2)`（下载名 `siyuan-speed-switch-quick-actions.json`）。
- `v0.30.0`（commit `f25070c1`）引入信封格式 `{schemaVersion: 1, quickActions, floatingBall: {schemaVersion: 1, enabled, appearance, behavior, actions}}`（当时还没有 `clickAction` / `digitSlots`），因此 v0.30.0 信封属于**早期 v1 形状**，不是 N-2。
- 无版本对象信封与 `schemaVersion: 0` 对象信封是既有导入器容忍的 v0 迁移形状；git tag 历史中不存在更早的、带独立版本号的 N-2 导出格式（v0 就是最早格式）。
- fixture：
  - `floating-ball-v0-v0.29.0-bare-quick-actions.json`：取自 `v0.29.0`（`c626059052855dbe07decad8a1214d98cd3677eb`）的 `src/quick-actions.js`，由 `sanitizeQuickActions(getDefaultQuickActions(), 12).items` 生成（对应 v0 裸数组导出形态）。
  - `floating-ball-v1-v0.30.0-envelope.json`：取自 `v0.30.0`（`9caa5b73128f94dee18ef2e2a919e21271c1f77f`）的 `src/floating-ball-settings-model.js` `exportFloatingBallSettings(createDefaultFloatingBallConfig(), getDefaultQuickActions())`。
  - `floating-ball-v1-v2027.1.0-envelope.json`：取自 `v2027.1.0`（`951c128bc837a201cf3b43f35ecc50f25af2f8ad`）；该 tag 的 `src/floating-ball-settings-model.ts` 等文件与 main `ce838049` 逐字节相同（`git diff --stat v2027.1.0 ce838049 -- src/floating-ball-settings-model.ts src/floating-ball-model.ts src/quick-actions.ts` 为空），由当前同源模块 `exportFloatingBallSettings` 生成。

### config pack（`src/config-pack-model.ts`）

- `CONFIG_PACK_SCHEMA_VERSION = 1`，自 `v0.33.0`（commit `dcef7e47`）引入起只有 v1，从未发布过 v0 或更早版本 → N-1 / N-2 均不存在；门禁 `compatVersions = []`，未来/非法/缺失版本一律 fail-closed 并隔离原文。
- fixture：
  - `config-pack-v1-v0.33.0.json`：由 `v0.33.0`（`2f9bf28a4bf6dcc56ad9b8a177f19ce1336593de`）的 `src/config-pack-model.js` `buildConfigPack(...)` 生成（`generatedAt: 1000` 固定，保证可复现）。
  - `config-pack-v1-v2027.1.0.json`：由 `v2027.1.0`（与 main 同源）的 `buildConfigPack(...)` 生成。

### document sets（`src/document-sets.ts`）

- `DOCUMENT_SET_SCHEMA_VERSION = 1`，自初始版本（commit `d27fde01`，最早 tag `v0.16.16` 已包含 `src/document-sets.js`）起信封即 `{schemaVersion: 1, sets}`，从未发布过更早的版本化格式 → 版本化 N-1 / N-2 均不存在。
- 既有导入器历史接受无版本裸数组与 `{sets}`（无版本）途径；测试 `tests/storage-migration.test.cjs` 另要求 `{schemaVersion: 0, sets: [...]}` 迁移到 1 且状态为 `migrated`。因此门禁仍声明 `compatVersions = [0]` + `migrateDocumentSetsV0ToV1`：
  - `schemaVersion: 0` 是既有迁移演练容忍的 stale 版本，**不是**任何已发布 tag 的导出格式，本目录不伪造 v0 快照；
  - 裸数组/无版本对象由门禁在进入 `lv-boundary-schema` 前归一为 v0 再串行迁移到 v1。
- fixture：
  - `document-sets-v1-v0.16.16.json`：取自 `v0.16.16`（`ca28985f032bf721da2b8cc839affbc5db1cf6ba`）的 `src/document-sets.js` `normalizeDocumentSets([...]).sets` 生成的稳定持久化形态 `{schemaVersion: 1, sets}`。
  - `document-sets-v1-v2027.1.0.json`：由 `v2027.1.0`（与 main 同源）的 `normalizeDocumentSets` 生成的稳定持久化形态（含当前 `versions: []` 字段）。

## 复现方式

旧 tag 的 `src` 为编译后的 CommonJS `.js`，可直接 `require` 生成快照：

```bash
# 以 v0.29.0 为例：把 tag 的 src 导出到临时目录后再 require
git archive v0.29.0 src | tar -x -C "$TEMP/speed-fixtures-gen/v0.29.0"
# 其他 tag：v0.30.0 / v0.33.0 / v0.16.16 / v2027.1.0 同理
```

`v2027.1.0` 与 `main` 的上述模块一致，也可直接通过 `node --require ./tests/ts-register.cjs` 加载当前 `src/*.ts` 生成。
