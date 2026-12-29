#!/usr/bin/env node
/* 真实思源核心路径发版门禁（2026-10-31 方向收敛第一件）：
   本机存在思源内核时，发版门禁（verify:release）强制在隔离工作区跑完核心用户路径 E2E：
   呼出切换器、过滤页签、搜索打开文档、收藏、误关恢复、今日日记、工作台全部默认组件
   真实数据（0 失败态）、片段实验室启用/停用与缩放防截断，并同步生成真实宿主截图。
   T-W2-10：CI 无核场景必须显式标注 SKIPPED（日志 + GitHub warning + step summary），禁止静默 exit(0) 假绿。 */
import {spawnSync} from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {resolveInstall} from "./e2e/lib.mjs";

const repoRoot = path.resolve(import.meta.dirname, "..");

spawnSync("node", [path.join(repoRoot, "scripts", "cleanup-e2e-artifacts.cjs")], {stdio: "ignore"});

function emitExplicitSkip(reason) {
    const safeReason = String(reason || "unknown").replace(/\s+/g, " ").trim();
    const line = `[e2e:core] SKIPPED: CI 环境未安装思源内核，真实核心路径 E2E 未执行（reason=${safeReason}）`;
    console.log(line);
    const summary = [
        "## E2E Core Gate: SKIPPED",
        "",
        "- Status: **SKIPPED** (not passed)",
        "- Reason: SiYuan kernel is unavailable in this CI environment.",
        `- Detail: ${safeReason}`,
        "",
    ].join("\n");
    if (process.env.GITHUB_ACTIONS === "true") {
        console.log(`::warning title=E2E Core Gate SKIPPED::${line.replace(/[\r\n]/g, " ")}`);
        if (process.env.GITHUB_STEP_SUMMARY) {
            try {
                fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary, "utf8");
            } catch {
                // 摘要写入失败不阻断显式 SKIPPED 日志
            }
        }
    }
    if (process.env.SWSS_E2E_SKIP_RECEIPT) {
        try {
            fs.mkdirSync(path.dirname(process.env.SWSS_E2E_SKIP_RECEIPT), {recursive: true});
            fs.writeFileSync(process.env.SWSS_E2E_SKIP_RECEIPT, JSON.stringify({
                status: "skipped",
                ecosystem: "siyuan-speed-switch",
                reason: safeReason,
                at: new Date().toISOString(),
            }, null, 2) + "\n", "utf8");
        } catch {
            // 回执路径不可写时仍保留显式日志
        }
    }
    process.exitCode = 0;
}

let install = null;
let installError = null;
if (process.env.SWSS_E2E_FORCE_SKIP === "1") {
    installError = new Error(process.env.SWSS_E2E_FORCE_SKIP_REASON || "forced skip");
} else {
    try {
        install = resolveInstall();
    } catch (error) {
        installError = error;
    }
}

if (!install) {
    const allowSkip = process.env.CI === "true" && process.env.SWSS_REQUIRE_REAL_SIYUAN !== "1";
    if (allowSkip) {
        emitExplicitSkip(installError?.message || installError);
    } else {
        console.error(`[e2e:core] 本机发版门禁必须具备真实思源内核：${installError?.message || installError}`);
        process.exitCode = 1;
    }
} else {
    console.log(`[e2e:core] 使用真实思源内核执行核心路径门禁：${install.kernel}`);
    const specs = [
        "core-paths",
        "full-interactive-browser-audit",
        "user-experience-full-journey",
        "ecosystem-features-browser-audit",
        "smoke-desktop",
        "open-flow",
        "split-open",
        "first-open",
        "surface-close",
        "favorites-flow",
        "recent-closed-flow",
        "doc-preview-layout",
        "panel-interaction-layout",
        "snippet-studio-entry",
        "audit-regressions",
    ];

    const result = spawnSync(
        process.platform === "win32" ? "pnpm.cmd" : "pnpm",
        ["exec", "playwright", "test", "--config", "playwright.e2e.config.mjs", ...specs],
        {cwd: repoRoot, stdio: "inherit", shell: process.platform === "win32"},
    );

    process.exitCode = result.status ?? 1;
}
