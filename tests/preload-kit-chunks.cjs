// W5-B3 Stage B：lv-notice-kit 将写盘日记实现下沉 lv-kit-compass-daily。
// Node 单测预注入 official public 分包到 __LV_KIT_CHUNKS__，避免无 DOM 时 withDocLock/daily 入口返回 null。
require("../public/lv-kit-compass-daily.js");
globalThis.__LV_KIT_CHUNKS__ = globalThis.__LV_KIT_CHUNKS__ || {};

// T-W2-17：Node 单测无插件资产 fetch，预注入共享紧凑字典（等价插件 onload 拉取 asset/pinyin-dict.json 成功）。
const pinyinEngine = require("../src/pinyin-engine.ts");
pinyinEngine.setPinyinDict(require("../public/asset/pinyin-dict.json"));
