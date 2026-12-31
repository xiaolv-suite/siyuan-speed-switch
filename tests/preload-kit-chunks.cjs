// W5-B3 Stage B：lv-notice-kit 将写锁/日记实现下沉 lv-kit-compass-daily。
// Node 单测预注册 official public 分包到 __LV_KIT_CHUNKS__，避免无 DOM 时 withDocLock/daily 入口返回 null。
require("../public/lv-kit-compass-daily.js");
globalThis.__LV_KIT_CHUNKS__ = globalThis.__LV_KIT_CHUNKS__ || {};
