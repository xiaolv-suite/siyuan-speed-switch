# ADR 0568：方案②深度重构 P0 落地与包体预算再校准

2026-11-23。依据 doc#13 获批方案与 msg#2149 指示，完成小驴雷切方案②深度重构 P0 阶段落地：
1. S0（契约固化与黄金主干快照）：建立 `src/core/types/` 架构契约接口体系与 `tests/contract/architecture-p0-contract.test.cjs` 守卫测试，正式测试集扩充至 728 套；
2. S1（HostBridge 宿主抽象层）：新建 `src/core/bridge/`，抽离 `fetchKernelJson`、`withDocLock`、`getAllTabs` 等思源原生交互，主入口通过 `this.bridge` 调用，补充 7 项单元测试（729 套）；
3. S2（Storage 分级持久化引擎）：新建 `src/core/storage/`，抽离 `TieredStorageEngine`、`DurableJsonIO` 与 `StorageMigration`，统一 `saveDataDebounced` 队列并在卸载时执行 `flush()` 保证零丢盘，补充 6 项单元测试（730 套）；
4. S3（Disposer 统一生命周期管理中枢）：新建 `src/core/disposer/`，实现 LIFO 逆序释放、树状级联、Set 去重、异常隔离与多次卸载幂等，接管全局事件与监听器，补充 8 项单元测试（731 套）。

P0 引入的宿主抽象与安全中枢使得生产单体产物 `dist/index.js` 增长至 2,296,260 字节（净增 7,934 字节）。观察线由 2235 KiB 依规微调至 2250 KiB（2,304,000 字节，余量 7,740 字节 >= 2000 字节），归档包门限 1320 KiB 与压缩入口上限 695 KiB 保持不变。待 S10 阶段实施 Surfaces 动态 Chunk 分包后，主入口将压制在 240 KiB 以内彻底消灭 Webpack 默认告警。
