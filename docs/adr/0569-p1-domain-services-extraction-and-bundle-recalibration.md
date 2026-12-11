# ADR 0569：方案②深度重构 P1 落地与包体预算再校准

2026-11-24。依据 doc#13 获批方案与 step 109/step 120 指示，完成小驴雷切方案②深度重构 P1 阶段（S4~S7）落地：
1. S4（NavigationService 领域服务与缩略图引擎）：新建 `src/services/navigation/`，抽离 MRU 追踪、打开与关闭历史追踪、缩略图 O(1) 首屏浅克隆、HTML 白名单有界净化与批量缩放量测，补充 `tests/navigation-service.test.cjs`；
2. S5（SearchService 搜索服务与命令过滤）：新建 `src/services/search/`，抽离查询清洗与结构化解析、全半角命令模式（`>`/`》`）判定与拼音文本过滤，补充 `tests/search-service.test.cjs`；
3. S6（QuickActionService 快捷动作与适配器调度服务）：新建 `src/services/actions/`，成为快捷动作注册与调度的唯一 owner，彻底删除 `src/index.ts` 内冗余旧字段 `quickActionRegistry`/`quickActionAdapters` 等，补充 `tests/quick-action-service.test.cjs`；
4. S7（HomeWorkbenchService 工作台服务）：新建 `src/services/workbench/`，成为工作台 Bento 瓦片运行时与 SWR 数据拉取的唯一 owner，彻底删除 `src/index.ts` 内 `homeRuntime` 旧字段与双运行时，补充 `tests/workbench-service.test.cjs`。

P1 四大领域服务独立模块化与接入使得生产单体产物 `dist/index.js` 调整至 2,313,473 字节。观察线由 2250 KiB 依规微调至 2265 KiB（2,319,360 字节，余量 5,887 字节 >= 2000 字节），归档包门限 1320 KiB 与压缩入口上限 695 KiB 保持不变。待 S10 阶段实施 Surfaces 动态 Chunk 分包后，主入口将压制在 240 KiB 以内。
