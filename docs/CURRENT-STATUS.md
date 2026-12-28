# 当前状态与开放待办指针

更新：2026-12-28（`v2026.12.51` 已由 tag CI 发布 GitHub Release（release id 500175745，published 2026-12-28T00:40:08Z），Linux CI 实测资产与 sidecar 已回写；现进入 `v2026.12.53` 热修发版准备：修复切换器分组稀疏组列数收敛与窄中栏宽卡降级，未打 tag）。
- Release 实际构建（2026-12-28，v2026.12.51 tag CI Linux，release id 500175745，published 2026-12-28T00:40:08Z）：`package.zip` 1281263 B / SHA-256 `28622949947d677f9158c3b8b514547b321d7de3a12df0b44051fd7077cfa055`；`package.zip.sha256` 已按 Release 实际资产回写（bare-hex + 换行 65 B，asset digest `4085df16377e44167829e5050de25a2233d9bbab706307949ee7169e410014e1`），发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1281263 B 字节相同、SHA `b5ba1fe88ba8245b585686e06850fd5a63762b161fb0435062d7211f034adbcd` 不同；Release 资产含 `package.zip`、`package.zip.sha256`）。
- Release 实际构建（2026-12-27，v2026.12.48 tag CI Linux，release id 499231257，published 2026-12-27T05:59:42Z）：`package.zip` 1280720 B / SHA-256 `a970c24095760073c2b3626a25f882db38c18e0d785e03da8987fac1d5d1214a`；`package.zip.sha256` 已按 Release 实际资产回写（bare-hex + 换行 65 B，asset digest `77c822b81173e43eaf6071751666ea3f6d900479cbc3da908ef3cdb5ee2d1b1e`），发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1280715 B 字节数不同、SHA `d3561d6fdd09af61273cadcc3ca6c9a3df40561ad86772e21da3e04771e7dabd` 不同；Release 资产含 `package.zip`、`package.zip.sha256`）。
- Release 实际构建（2026-12-25，v2026.12.43 tag CI Linux，release id 496887881，published 2026-12-25T03:29:02Z）：`package.zip` 1280408 B / SHA-256 `d50303d4f6252b15c7039bdd56695d0a38a33812e36d0cf82d9e969f32b9429c`；`package.zip.sha256` 已按 Release 实际资产回写（bare-hex + 换行 65 B，asset digest `62cd94b206c343bf5f223ff290325ea4756dc6d693bb37c39ade0463d6dce7b0`），发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1280408 B 字节相同、SHA `e72daa250c30edeb9cb5e4c044ba4da25f6b04c9d9f5e558410cabf499762764` 不同；Release 资产含 `package.zip`、`package.zip.sha256`）。
- Release 实际构建（2026-12-25，v2026.12.42 tag CI Linux，release id 496756000，published 2026-12-25T00:22:19Z）：`package.zip` 1274699 B / SHA-256 `86458308fed816bc189bc4db09c50e7063fedb61d1e5325a2a883f0dd6a3cda3`；`package.zip.sha256` 已按 Release 实际资产回写（bare-hex + 换行 65 B，asset digest `ef9391684f4cf0d18fb7f75ae4607210b08bb38dd6b8192d6392022e8e3fdab6`），发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1274699 B 字节相同、SHA `207600fb4daec9fe796cdf849e3841376acbbe8de49fb32548c1e40ae046b020` 不同；Release 资产含 `package.zip`、`package.zip.sha256`）。
- Release 实际构建（2026-12-24，v2026.12.41 tag CI Linux，release id 496461539，published 2026-12-24T18:14:19Z）：`package.zip` 1275229 B / SHA-256 `c247c23a5bc278aa263a5b581197f5cdc46ac865f9d17d8d58e9872e5c07f3c6`；`package.zip.sha256` 已按 Release 实际资产回写（bare-hex + 换行 65 B，asset digest `8b0df80411a542e1e1f86e808ebd84a99aa1d18bb92c51120aa0949846beada5`），发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1275229 B 字节相同、SHA `ac7af52d81a42847110754b0e7902340bf02213dfe1e50c0279a2f342b9c2ddb` 不同；Release 资产含 `package.zip`、`package.zip.sha256`）。
- Release 实际构建（2026-12-24，v2026.12.40 tag CI Linux，release id 496088514）：`package.zip` 1273937 B / SHA-256 `bd3431d770b3765b31ea512f4dd02d31107c5edd84baafe721b4de6d7724fbce`；`package.zip.sha256` 已按 Release 实际资产回写（bare-hex + 换行 65 B，asset digest `62001d58c54d948b7830ae5e2b12db7c6c05f95eae7f51fa70b5b67f2e5c8e46`），发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1273937 B 字节相同、SHA `be1666e8632f11e3db56c717c730b3a66e20d233782fe44ed0d03e3ce399793d` 不同；Release 资产含 `package.zip`、`package.zip.sha256`）。
- Release 实际构建（2026-12-24，v2026.12.39 tag CI Linux，release id 495854940）：`package.zip` 1273095 B / SHA-256 `c74b0bf34da673799e42e4b70a80cb76937aaf53d1e72f07ac38687b8f033ddf`；`package.zip.sha256` 已按 Release 实际资产回写（bare-hex + 换行 65 B），发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1273095 B 字节相同、SHA `aa8bc5a0fccbb4fb9fd36d05384a781a592f1119b3823c7b6da06624ba501298` 不同；Release 资产含 `package.zip`、`package.zip.sha256`）。
- Release 实际构建（2026-12-24，v2026.12.38 tag CI Linux，release id 495474541）：`package.zip` 1270991 B / SHA-256 `b7e794d2814dc1ecf7066d43ec0813a04003ad923d86b6fa3620b524a24fad16`；`package.zip.sha256` 已按 Release 实际资产回写，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1270991 B 字节相同、SHA `e45efd0a2375356a7767b28e69955fbf225a5e9b42be4795e825badcba6123cb` 不同；Release 资产含 `package.zip`、`package.zip.sha256`）。
- Release 实际构建（2026-12-23，v2026.12.37 tag CI Linux，release id 494563521）：`package.zip` 1271289 B / SHA-256 `aa4f058afe0884d5fe87ea0e592f77876a18d4c818819edc61c9be2d032c48d1`；`package.zip.sha256` 已按 Release 实际资产回写，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1271289 B 字节相同、SHA `179e8c1b412c5210f4299a0c5c5926ac11e3e4e3aa821aef831324397f329d6e` 不同；Release 资产含 `package.zip`、`package.zip.sha256`）。
- Release 实际构建（2026-12-22，v2026.12.36 tag CI Linux，release id 493106368）：`package.zip` 1271316 B / SHA-256 `eb96287c5655ce01bd345620e7064ca59a8660d5277c7b753ef22b00c1031e22`；`package.zip.sha256` 已按 Release 实际资产回写，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1271316 B 字节相同、SHA `3efc2dcf7e82ecd367d0e3fda86ad7969949d6da4ccae17bccd26afd844a22c0` 不同；Release 资产含 `package.zip`、`package.zip.sha256`）。
- Release 实际构建（2026-12-21，v2026.12.34 tag CI Linux，release id 491282005）：`package.zip` 1283977 B / SHA-256 `cece6a999502527f22a88809fffb0a227f835a718ce797a635668fc2a247e15d`；`package.zip.sha256` 已按 Release 实际资产回写，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1283977 B 字节相同、SHA `429830e652886a354014228f13bf9054e155252b3f2052e5f8d730100564586e` 不同；Release 资产含 `package.zip`、`package.zip.sha256`）。

> **发布状态口径（2026-12-28）**：已发布的是 `v2026.12.51`（GitHub Release，release id 500175745；tag CI Linux 实测资产与 sidecar 已回写）。当前本地 HEAD 领先 `v2026.12.51` tag，属于 **`v2026.12.53` 热修本地候选**：修复切换器分组稀疏组列数收敛与窄中栏宽卡降级（发版准备中，未打 tag）；tag `v2026.12.51` 已发布、未同步 live；`package.json` / `plugin.json` 与代码常量、README/ROADMAP/CHANGELOG、readiness 版本元数据均为 `2026.12.53`。下文归档条目与更早记录描述已发布基线与历史。

## v2026.12.53 热修本地候选（未发布，v2026.12.53）

- 本地 Windows 构建复核（2026-12-28，v2026.12.53 候选）：`dist/index.js` 1287821 B（gzip 373342 B）、`dist/index.css` 544309 B、`package.zip` 1282300 B（本地 Windows 快照 SHA-256 `97374b196d2dd922f81a9a34c6b04d9718fbbaed524191ea866e476c4481afa6`）；PR #57 Linux CI 实测 `package.zip` 1282300 B / SHA-256 `ef9f79f63ff44dfff410361a64f71e10802b53b37681d38f16367bada75685de`，`package.zip.sha256` 已对齐 Linux CI 快照；正式资产待 tag 后按 Release 回写；`pnpm check`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`pnpm test` 通过。
- 版本与文档升版（2026-12-28，v2026.12.53 发版准备）：修复切换器按笔记本/收藏等分组且列数为 2（宽卡）时，稀疏组只占 1/N 列宽、窄中栏文字被裁切的问题；分组内按实际卡片数收敛列数，窄中栏宽卡自动降级纵向并允许信息行换行；宽屏外观、无分组显式列数与移动端保持不变；`package.json` / `plugin.json` / `src/constants.ts` 与版本契约测试、README 双语、ROADMAP、CHANGELOG 与 readiness 元数据同步 2026.12.53；未打 tag。

## v2026.12.51 发布记录（已发布，live 待同步）

- 发布与构建记录（2026-12-28，v2026.12.51）：Release 实际 `package.zip` 1281263 B / SHA-256 `28622949947d677f9158c3b8b514547b321d7de3a12df0b44051fd7077cfa055`（tag CI Linux，release id 500175745，published 2026-12-28T00:40:08Z）；`package.zip.sha256` 已按 Release 实际资产回写（bare-hex + 换行 65 B，asset digest `4085df16377e44167829e5050de25a2233d9bbab706307949ee7169e410014e1`）；本地 Windows 快照 `dist/index.js` 1287720 B（gzip 373299 B）、`dist/index.css` 541146 B、`package.zip` 1281263 B / SHA-256 `b5ba1fe88ba8245b585686e06850fd5a63762b161fb0435062d7211f034adbcd` 留档（平台构建差异致哈希不同，以 Release 为准）；`pnpm check`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`pnpm test` 通过。
- 本地 Windows 构建复核（2026-12-27，v2026.12.48 候选）：`dist/index.js` 1287400 B（gzip 373349 B）、`dist/index.css` 541082 B、`package.zip` 1280715 B / SHA-256 `d3561d6fdd09af61273cadcc3ca6c9a3df40561ad86772e21da3e04771e7dabd`（本地快照，`package.zip.sha256` 与 package.zip 实算一致；正式资产以 GitHub Release 为准）；`pnpm check`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`pnpm test` 通过。
- 本地 Windows 构建复核（2026-12-25，v2026.12.43 候选）：`dist/index.js` 1,290,424 B（gzip 373,390 B）、`dist/index.css` 541,564 B、`package.zip` 1,280,408 B / SHA-256 `e72daa250c30edeb9cb5e4c044ba4da25f6b04c9d9f5e558410cabf499762764`（本地快照，`package.zip.sha256` 与 package.zip 实算一致）；`pnpm check`、`pnpm build`、`check:bundle`、`release:check`、`pnpm test` 通过。
- tag `v2026.12.28` 之后的本地提交：Release 状态/readiness 回写与 Linux zip preflight CI；topic#139 切换器中间卡片与自适应预览栏、64–72px 插件行与无文档时隐藏预览栏、readiness 本地快照刷新；Wave1 kit 同步（共享 K-03~K-06 与 sponsor-card 无损重压）；阶段 1 R-01/R-02/R-03（4 处原生 `confirm` 降级清零、动态浮层层级、近期搜索 Enter/关面板记录并持久化 + 焦点陷阱清理挂销毁回调）；Q-01 收藏/历史面板、FAB、片段浮层收敛到令牌与动态上限。
- 测试夹具更新（2026-12-19，本地候选）：`tests/fixtures/siyuan-api-contract.json` 从 SiYuan `3.8.8` 刷到 `3.9.0`（上游 tag `v3.9.0` 的 `kernel/apicontract/schema.json`，39 条内核端点、4 条非内核字面量，`subsetSha256` 见夹具 `source`）；`scripts/gen-api-contract.cjs` 补 `/api/ai/`、`/api/network/` 前缀归类与公共包/契约事实端点清单，移除不再命中的旧归类。仅测试夹具与生成脚本，不改产品行为，雷切冻结面未动。
- 以上仅为本地提交与本地验证记录，不代表已发布或已同步 live；发版仍需门禁、构建与验收复核。

## 遗留编号速查（本仓相关）

- 已发布 `v2026.12.28`：`K-01` 通知套件零行为瘦身、`K-02` 罗盘拆 `lv-kit-capture.js` 懒分包（备份/恢复归 `lv-kit-vault.js`）；雷切维持冻结，只修缺陷。
- 本地候选（未发布）：`R-01` 4 处原生 `confirm` 降级清零（返回 false 或自建 DOM 确认框）；`R-02` `3100` 家族 6 处接动态层级；`R-03` 近期搜索改 Enter/关面板记录并持久化 + 焦点陷阱清理挂销毁回调；`Q-01` 层级令牌统一。
- 已作废/冻结面：`R-05`/`R-06` 按 ADR 0534 冻结面标**已作废、不排期**（无原始定义，见 v2026.12.52 核对表）；`R-08` 等属冻结面不碰（维持 ADR 0534 纯修复口径，不扩功能）；`P-08`（人脉）无原始定义，按核对表建议作废/待 owner 重列；`F-07`/`F-08`（闪卡，v2026.12.49）、`E-06`（考试，v2026.12.49）、`X-04`（常用，v2026.12.50）已闭环，移除旧后移指针；旧《12.22 遗留与验证债》§六 原件缺失，**已作废**，以 v2026.12.52 旧遗留核对表为准。

## 验收债 / NOT_TESTED 与已知验证边界

以下均为验证债，**不得写成 PASS**：
- 旧《12.22 遗留与验证债》§六 已作废（以 v2026.12.52 核对表为准）；旧「雷切 3.8.8→3.9.0 夹具」验证债已由 3.9.1 基线/隔离 E2E 取代，不再引用；以下真机/真实服务缺口仍保留为未验收债。
- 12.22 走查 NOT_TESTED 清单（闪卡移动复习空态、管家引导横滑、桌面 3 子项）无雷切专属夹具项；本仓 12.22 隔离真机走查未执行。
- 真机/Android 模拟器：软键盘、返回键、旋转/安全区、`(hover:none)`、真实触摸惯性未验收（AVD `coolapk` 可用，Chrome 访问评审内核待试）。
- 真实服务与多端：真实 AI provider/额度、真实高德 Key（按既有裁定暂缓）、跨设备同步冲突、双物理设备验证未验收；不得用自动化/浏览器夹具替代。
- API 契约夹具边界：v3.9.0 夹具只保证与上游契约快照一致，不保证与运行时内核一致；运行时真值以 `docs/kernel-api-smoke-*.md` 实测为准，历史实测分歧仍登记在 `tests/kernel-endpoint-contract.test.cjs` 的 `MEASURED_DIVERGENCE`（3.8.4 实测）。

## 开放待办与历史归档

- 当前开放待办只在本文件维护。
- 历史 TODO/ROADMAP/backlog 池已移至 [docs/archive/README.md](archive/README.md)，原路径（除特殊说明外）保留短指针。
- 归档注记：已落地旧项：「Style Settings 可视化调参」「LCS 双栏差异」已落地，不再重复排期；根目录 ROADMAP.md（基线 v2026.12.28）与 BLOCKERS.md 为当前有效文档（ROADMAP 同时被 root-doc-budget.test.cjs 的根文档预算/归档契约保留，不移动）；历史 TODO/DECISIONS/PROGRESS 已在 docs/archive/；开放待办只维护在 docs/CURRENT-STATUS.md（指针到 docs/current-status-index.json）。
- 版本与发布状态以 README/CHANGELOG 与 docs/releases/ 为准：已发布 `v2026.12.28`（GitHub Release）为共享底座 K-01/K-02 分包同步与契约夹具更新，无行为变化；本地候选见文首。
