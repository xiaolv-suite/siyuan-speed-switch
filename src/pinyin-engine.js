// T-W2-17 共享 lv-pinyin 适配层（小驴雷切）
// 引擎与紧凑字典来自 lv-kit 投射（src/libs/core/lv-pinyin.ts + public/asset/pinyin-dict.json），
// 本仓不再内置 vendor tiny-pinyin。字典在插件启动时按需拉取公共资产，
// 8s 超时 / 失败静默降级（不阻塞基础子串搜索）。
"use strict";

const lvPinyin = require("./libs/core/lv-pinyin.ts");

const PINYIN_DICT_PATH = "/plugins/siyuan-speed-switch/asset/pinyin-dict.json";
const PINYIN_FETCH_TIMEOUT_MS = 8000;

function setPinyinDict(input) {
    lvPinyin.setPinyinDict(input);
}

function pinyinReady() {
    return lvPinyin.pinyinReady();
}

function getPinyinInitials(text) {
    return lvPinyin.getPinyinInitials(text);
}

function toPinyinForms(text) {
    return lvPinyin.toPinyinForms(text);
}

/** 悬浮球单键跳转用：汉字取 kit 声母首字母，ASCII 字母数字直返，空串/未知返回 ""。 */
function getFirstLetter(input) {
    if (!input) return "";
    const trimmed = String(input).trim();
    if (!trimmed) return "";
    const firstChar = ([...trimmed][0] || "").toLowerCase();
    if (!firstChar) return "";
    if (/^[a-z0-9]$/.test(firstChar)) return firstChar;
    if (!pinyinReady()) void ensurePinyinDict();
    try {
        return lvPinyin.getCharInitial(firstChar) || "";
    } catch (_) {
        return "";
    }
}

let dictLoadPromise = null;

/** 拉取并注入公共资产 asset/pinyin-dict.json；单例 Promise，失败/超时静默降级。 */
function ensurePinyinDict() {
    if (pinyinReady()) return Promise.resolve(true);
    if (dictLoadPromise) return dictLoadPromise;
    const load = (async () => {
        try {
            if (typeof fetch !== "function" || typeof location === "undefined") return false;
            const url = `${location.origin}${PINYIN_DICT_PATH}`;
            const controller = typeof AbortController === "function" ? new AbortController() : null;
            const timer = controller
                ? setTimeout(() => controller.abort(), PINYIN_FETCH_TIMEOUT_MS)
                : null;
            try {
                const response = await fetch(url, controller ? {signal: controller.signal} : undefined);
                if (!response || !response.ok) return false;
                const data = await response.json();
                setPinyinDict(data);
                return pinyinReady();
            } finally {
                if (timer !== null) clearTimeout(timer);
            }
        } catch (_) {
            setPinyinDict(null);
            return false;
        }
    })();
    dictLoadPromise = load.then((ok) => {
        if (!ok) dictLoadPromise = null;
        return ok;
    });
    return dictLoadPromise;
}

/** 测试/重载用：清空加载缓存（不动已注入字典）。 */
function resetPinyinDictLoader() {
    dictLoadPromise = null;
}

module.exports = {
    PINYIN_DICT_PATH,
    PINYIN_FETCH_TIMEOUT_MS,
    setPinyinDict,
    pinyinReady,
    getPinyinInitials,
    toPinyinForms,
    getFirstLetter,
    ensurePinyinDict,
    resetPinyinDictLoader,
};
