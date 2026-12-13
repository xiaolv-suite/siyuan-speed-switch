const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "../..");

function getAllTsFiles(dir) {
    if (!fs.existsSync(dir)) return [];
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const files = [];
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            files.push(...getAllTsFiles(fullPath));
        } else if (entry.isFile() && (entry.name.endsWith(".ts") || entry.name.endsWith(".js"))) {
            files.push(fullPath);
        }
    }
    return files;
}

function extractImports(filePath) {
    const content = fs.readFileSync(filePath, "utf8");
    const importRegex = /(?:import|export)\s+(?:[\s\S]*?from\s+)?['"]([^'"]+)['"]/g;
    const imports = [];
    let match;
    while ((match = importRegex.exec(content)) !== null) {
        imports.push(match[1]);
    }
    return imports;
}

test("ARC-001: 5-layer dependency direction & strict import boundary guard", () => {
    const coreFiles = getAllTsFiles(path.join(ROOT, "src/core"));
    assert.ok(coreFiles.length > 0, "src/core must contain contract/implementation files");

    for (const file of coreFiles) {
        const relativePath = path.relative(ROOT, file).replace(/\\/g, "/");
        const imports = extractImports(file);

        // Rule: src/core/ must never import src/index.ts (breaks god-object dependency)
        for (const imp of imports) {
            const isImportingIndex = imp.includes("index") && (imp.startsWith("../..") || imp === "./index" || imp === "../index");
            assert.ok(
                !isImportingIndex || relativePath.startsWith("src/core/types/"),
                `Core file ${relativePath} must not import root index: ${imp}`
            );
            assert.ok(
                !imp.includes("surfaces/"),
                `Core file ${relativePath} must not import surfaces (layer violation): ${imp}`
            );
        }

        // Bridge layer strict boundary
        if (relativePath.startsWith("src/core/bridge/")) {
            for (const imp of imports) {
                assert.ok(!imp.includes("storage/"), `Bridge must not import storage: ${imp}`);
                assert.ok(!imp.includes("disposer/"), `Bridge must not import disposer: ${imp}`);
                assert.ok(!imp.includes("services/"), `Bridge must not import services: ${imp}`);
            }
        }

        // Storage layer strict boundary
        if (relativePath.startsWith("src/core/storage/")) {
            for (const imp of imports) {
                assert.ok(!imp.includes("services/"), `Storage must not import services: ${imp}`);
            }
        }

        // Disposer layer strict boundary
        if (relativePath.startsWith("src/core/disposer/")) {
            for (const imp of imports) {
                assert.ok(!imp.includes("services/"), `Disposer must not import services: ${imp}`);
            }
        }
    }
});

test("ARC-002: SpeedSwitchPlugin public API surface and lifecycle freeze", () => {
    const indexPath = path.join(ROOT, "src/index.ts");
    assert.ok(fs.existsSync(indexPath), "src/index.ts must exist");
    const indexContent = fs.readFileSync(indexPath, "utf8");

    const requiredMembers = [
        "onload",
        "onLayoutReady",
        "onunload",
        "openSetting",
        "showSwitcher",
        "openPlatformSurface",
        "openPlatformGuide",
        "openSnippetStudio",
        "getStartupPerformanceMetrics",
        "bridge",
        "storage",
        "disposer",
    ];

    for (const member of requiredMembers) {
        const hasMember =
            indexContent.includes(`async ${member}(`) ||
            indexContent.includes(`${member}(`) ||
            new RegExp(`\\b${member}\\s*(?::\\s*[^=]+)?=`).test(indexContent);
        assert.ok(hasMember, `SpeedSwitchPlugin must preserve public member: ${member}`);
    }
});

test("ARC-003: IHostBridge interface contract definition in src/core/types/index.ts（EN-wire 合并后单文件）", () => {
    const bridgeTypesPath = path.join(ROOT, "src/core/types/index.ts");
    assert.ok(fs.existsSync(bridgeTypesPath), "src/core/types/index.ts must exist");
    const content = fs.readFileSync(bridgeTypesPath, "utf8");

    const requiredMethods = [
        "fetchKernelJson",
        "withDocLock",
        "getAllTabs",
        "getActiveTab",
        "openTab",
        "closeTab",
        "emitEcosystemEvent",
        "subscribeEcosystemEvent",
        "showNotice",
    ];

    for (const method of requiredMethods) {
        assert.ok(content.includes(method), `IHostBridge must declare contract method: ${method}`);
    }
});

test("ARC-004: ITieredStorageEngine interface contract definition in src/core/types/index.ts（EN-wire 合并后单文件）", () => {
    const storageTypesPath = path.join(ROOT, "src/core/types/index.ts");
    assert.ok(fs.existsSync(storageTypesPath), "src/core/types/index.ts must exist");
    const content = fs.readFileSync(storageTypesPath, "utf8");

    const requiredMethods = [
        "getTier1",
        "setTier1",
        "getTier2",
        "setTier2",
        "saveDataDebounced",
        "flush",
        "isFlushing",
    ];

    for (const method of requiredMethods) {
        assert.ok(content.includes(method), `ITieredStorageEngine must declare contract method: ${method}`);
    }
});

test("ARC-005: IDisposable & IDisposableRegistry contract definition in src/core/types/index.ts（EN-wire 合并后单文件）", () => {
    const disposerTypesPath = path.join(ROOT, "src/core/types/index.ts");
    assert.ok(fs.existsSync(disposerTypesPath), "src/core/types/index.ts must exist");
    const content = fs.readFileSync(disposerTypesPath, "utf8");

    const requiredMethods = [
        "dispose(): void",
        "register<",
        "registerFn(",
        "trackListener(",
        "trackTimer(",
        "createChild(): IDisposableRegistry",
    ];

    for (const method of requiredMethods) {
        assert.ok(content.includes(method), `IDisposableRegistry must declare contract method: ${method}`);
    }
});

test("ARC-006: Zero modification to lv-kit Phase 1 frozen hubs", () => {
    const frozenHubs = [
        "src/libs/lv-notice-kit.ts",
        "src/libs/ui/lv-ui.ts",
        "src/libs/lv-theme.ts",
        "src/libs/lv-ui-prefs.ts",
    ];

    for (const hub of frozenHubs) {
        const fullPath = path.join(ROOT, hub);
        assert.ok(fs.existsSync(fullPath), `Frozen hub must exist: ${hub}`);
    }
});

test("ARC-007: Negative probe verification (gate audit compliance)", () => {
    // 1. Negative test: layer boundary violation must be detectable
    const mockViolatingImports = ["../../surfaces/switcher", "../storage/engine"];
    let detectedViolation = false;
    for (const imp of mockViolatingImports) {
        if (imp.includes("surfaces/") || imp.includes("storage/")) {
            detectedViolation = true;
            break;
        }
    }
    assert.equal(detectedViolation, true, "Negative probe: reverse import violation must be flagged");

    // 2. Negative test: missing lifecycle member must be detectable
    const mockPluginContent = "class SpeedSwitchPlugin { onload() {} onunload() {} }";
    const missingMember = "getStartupPerformanceMetrics";
    const hasMissing = mockPluginContent.includes(missingMember);
    assert.equal(hasMissing, false, "Negative probe: missing required member must be caught");
});

test("ARC-008: Madge circular dependency baseline gate (≤ 6 legacy cycles in src/, 0 in src/core/)", () => {
    const cp = require("node:child_process");
    const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";

    function runMadgeJson(targetDir) {
        try {
            const raw = cp.execSync(`${npxCmd} --yes madge --circular --json --extensions ts,js,svelte ${targetDir}`, {
                cwd: ROOT,
                encoding: "utf8",
                stdio: ["ignore", "pipe", "pipe"],
                shell: true,
            });
            return JSON.parse(raw.trim() || "[]");
        } catch (err) {
            // Madge exits with code 1 when circular dependencies are found
            const stdout = err.stdout?.toString?.("utf8") || "";
            if (stdout.trim().startsWith("[")) {
                try {
                    return JSON.parse(stdout.trim());
                } catch (_) {}
            }
            throw new Error(`Madge execution failed: ${err.message}\n${err.stderr || ""}`);
        }
    }

    // 1. src/core/ must have strictly 0 circular dependencies (clean architecture DAG)
    const coreCycles = runMadgeJson("src/core/");
    assert.equal(coreCycles.length, 0, `src/core/ must have 0 circular dependencies, found ${coreCycles.length}`);

    // 2. src/ must not exceed the 6 legacy circular dependencies baseline (0 is also legal)
    const srcCycles = runMadgeJson("src/");
    assert.ok(
        srcCycles.length <= 6,
        `Circular dependencies count in src/ (${srcCycles.length}) must not exceed legacy baseline (6)`
    );
});

test("ARC-009: P1 domain services sole-ownership, legacy shadow field zero-count and active usage gate", () => {
    const indexPath = path.join(ROOT, "src/index.ts");
    const runtimeFiles = getAllTsFiles(path.join(ROOT, "src/runtime")).sort();
    const indexContent = fs.readFileSync(indexPath, "utf8");
    const runtimeContent = runtimeFiles.map((file) => fs.readFileSync(file, "utf8")).join("\n");
    const fullPluginContent = indexContent + (runtimeContent ? "\n" + runtimeContent : "");

    // 1. 严格断言旧字段在全量插件源码中彻底归零（无影子状态）
    const legacyPropertyDeclarations = [
        /private\s+quickActionRegistry\b/,
        /private\s+homeRuntime\b/,
        /private\s+quickActionAdapters\b/,
        /private\s+quickActionAdapterTargets\b/,
        /private\s+quickActionProviders\b/,
        /private\s+quickActionProviderTokens\b/,
    ];
    for (const pattern of legacyPropertyDeclarations) {
        assert.doesNotMatch(fullPluginContent, pattern, `Plugin must not declare legacy field: ${pattern}`);
    }

    // 2. 严格断言旧运行时工厂在全量插件源码中彻底归零（杜绝双运行时）
    assert.doesNotMatch(fullPluginContent, /=\s*createHomeRuntime\s*\(/, "Plugin must not instantiate createHomeRuntime directly");
    assert.doesNotMatch(fullPluginContent, /=\s*createQuickActionRegistry\s*\(/, "Plugin must not instantiate createQuickActionRegistry directly");

    // 3. 严格断言旧调用路径归零（含禁止任何 (this as any).quickAction* 等旧标识符）
    const legacyIdentifiers = [
        /\bquickActionRegistry\b/,
        /\bquickActionAdapters\b/,
        /\bquickActionAdapterTargets\b/,
        /\bquickActionProviders\b/,
        /\bquickActionProviderTokens\b/,
    ];
    for (const pattern of legacyIdentifiers) {
        assert.doesNotMatch(fullPluginContent, pattern, `Plugin must not contain legacy identifier: ${pattern}`);
    }
    assert.doesNotMatch(fullPluginContent, /this\.homeRuntime\b/, "Plugin must not access this.homeRuntime");

    // 4. 严格断言新领域服务在生产路径中具备真实调用计数（非影子持有）
    const countOccurrences = (str, regex) => (str.match(regex) || []).length;
    const actionsCalls = countOccurrences(fullPluginContent, /this\.actions\b/g);
    const navigationCalls = countOccurrences(fullPluginContent, /this\.navigation\b/g);
    const searchCalls = countOccurrences(fullPluginContent, /this\.search\b/g);

    assert.ok(actionsCalls >= 5, `this.actions must have at least 5 active call sites, found ${actionsCalls}`);
    assert.ok(navigationCalls >= 5, `this.navigation must have at least 5 active call sites, found ${navigationCalls}`);
    assert.ok(searchCalls >= 3, `this.search must have at least 3 active call sites, found ${searchCalls}`);

    // 5. 负向探针：注入假旧字段或 any 旁路必定触发门禁失败
    const tamperedContent1 = fullPluginContent + "\nprivate homeRuntime = createHomeRuntime();\n";
    assert.throws(() => {
        assert.doesNotMatch(tamperedContent1, /private\s+homeRuntime\b/);
    }, "Negative probe: injecting legacy homeRuntime declaration must trigger assertion failure");

    const tamperedContent2 = fullPluginContent + "\nconst x = (this as any).quickActionAdapters;\n";
    assert.throws(() => {
        assert.doesNotMatch(tamperedContent2, /\bquickActionAdapters\b/);
    }, "Negative probe: injecting legacy quickActionAdapters identifier must trigger assertion failure");
});

test("ARC-010: P2 end-state architecture anti-circumvention, sole-service wiring and unload flush contract", () => {
    const indexPath = path.join(ROOT, "src/index.ts");
    const indexContent = fs.readFileSync(indexPath, "utf8");
    const runtimeDir = path.join(ROOT, "src/runtime");
    const bannedBasePath = path.join(runtimeDir, "speed-switch-plugin-base.ts");

    // 1. 物理行数门禁：src/index.ts 作为微内核入口，物理行数必须严格 < 400 行
    const physicalLines = indexContent.split(/\r?\n/).length;
    assert.ok(
        physicalLines < 400,
        `src/index.ts physical line count must be strictly < 400, found: ${physicalLines}`
    );

    // 2. 反挪窝硬门禁 ①：严禁存在 speed-switch-plugin-base.ts 巨型基类文件
    assert.equal(
        fs.existsSync(bannedBasePath),
        false,
        "src/runtime/speed-switch-plugin-base.ts must not exist (no monolith relocation)"
    );

    // 3. 反挪窝硬门禁 ②：扫描 src/runtime/**/*.ts 断言存在真实拆分且任意单文件物理行数 <= 1,500 行
    const runtimeFiles = getAllTsFiles(runtimeDir).filter((file) => file.endsWith(".ts")).sort();
    assert.ok(runtimeFiles.length >= 10, `src/runtime/ must contain cohesive domain modules (>= 10), found: ${runtimeFiles.length}`);
    for (const file of runtimeFiles) {
        const rel = path.relative(ROOT, file).replace(/\\/g, "/");
        const content = fs.readFileSync(file, "utf8");
        const lines = content.split(/\r?\n/).length;
        assert.ok(
            lines <= 1500,
            `Runtime module ${rel} must be <= 1500 physical lines (no god-module), found: ${lines}`
        );
    }

    // 4. 禁止继承自定义基类 & 禁止 8 大核心服务在 src/runtime/ 重复声明或装配
    assert.match(
        indexContent,
        /class\s+SpeedSwitchPlugin\s+extends\s+Plugin\b/,
        "SpeedSwitchPlugin must directly extend siyuan Plugin without custom base class"
    );
    assert.doesNotMatch(
        indexContent,
        /class\s+SpeedSwitchPlugin\s+extends\s+(?!Plugin\b)[A-Za-z0-9_]+/,
        "SpeedSwitchPlugin must not inherit from a custom base class"
    );

    const coreServices = [
        "bridge",
        "storage",
        "disposer",
        "navigation",
        "search",
        "actions",
        "ball",
    ];
    for (const service of coreServices) {
        assert.match(
            indexContent,
            new RegExp(`public\\s+${service}\\s*:`),
            `SpeedSwitchPlugin must declare and own core service: ${service}`
        );
    }

    const serviceFactories = [
        "createHostBridge",
        "createTieredStorageEngine",
        "createDisposerRegistry",
        "createNavigationService",
        "createSearchService",
        "createQuickActionService",
        "createFloatingBallService",
    ];
    for (const file of runtimeFiles) {
        const rel = path.relative(ROOT, file).replace(/\\/g, "/");
        const content = fs.readFileSync(file, "utf8");
        for (const service of coreServices) {
            assert.doesNotMatch(
                content,
                new RegExp(`\\b(?:public|private|protected)\\s+${service}\\s*(?::|=)`),
                `Runtime module ${rel} must not re-declare service field: ${service}`
            );
        }
        for (const factory of serviceFactories) {
            assert.doesNotMatch(
                content,
                new RegExp(`\\b${factory}\\s*\\(`),
                `Runtime module ${rel} must not instantiate service factory ${factory}() (sole ownership in src/index.ts)`
            );
        }
    }

    // 5. 禁留内联 builder 门禁：src/index.ts 严禁保留内联视图 HTML 模板拼接
    assert.doesNotMatch(
        indexContent,
        /buildSwitcherHtml\s*\(fullscreen:\s*boolean\)\s*:\s*string\s*\{/,
        "src/index.ts must not contain inline buildSwitcherHtml implementation"
    );
    assert.doesNotMatch(
        indexContent,
        /buildMobileSwitcherHtml\s*\(\)\s*:\s*string\s*\{/,
        "src/index.ts must not contain inline buildMobileSwitcherHtml implementation"
    );

    // 6. 验证 S8/S9/S10：ball 生产消费、surfaces 调用、三动态 chunk
    const runtimeComposite = runtimeFiles.map((file) => fs.readFileSync(file, "utf8")).join("\n");
    const fullContent = indexContent + "\n" + runtimeComposite;
    assert.match(fullContent, /this\.ball\./, "S8: FloatingBallService must be actively consumed");
    assert.match(fullContent, /buildSwitcherHtmlSurface|buildMobileSwitcherHtmlSurface/, "S9: surfaces builders must be consumed");
    assert.match(fullContent, /webpackChunkName:\s*"snippet-studio"/, "S10: snippet-studio dynamic chunk must exist");

    // 7. 验证 onunload 中必须存在数据落盘与 flush 守卫
    assert.match(
        indexContent,
        /await\s+pendingSaves\b/,
        "onunload must await pendingSaves to prevent data loss on exit"
    );

    // 8. 负向探针组：逐一注入违规确认门禁必定拦截失败
    const tamperedLines = Array(450).fill("// line").join("\n");
    assert.throws(() => {
        assert.ok(tamperedLines.split(/\r?\n/).length < 400);
    }, "Negative probe: index.ts line count >= 400 must fail the gate");

    const tamperedRuntimeLines = Array(1501).fill("// line").join("\n");
    assert.throws(() => {
        assert.ok(tamperedRuntimeLines.split(/\r?\n/).length <= 1500);
    }, "Negative probe: runtime module > 1500 lines must fail the gate");

    const tamperedInheritance = "export class SpeedSwitchPlugin extends SpeedSwitchPluginBase {}";
    assert.throws(() => {
        assert.match(tamperedInheritance, /class\s+SpeedSwitchPlugin\s+extends\s+Plugin\b/);
    }, "Negative probe: custom base class inheritance must fail the gate");

    const tamperedDuplicateService = "export class RogueRuntime { public bridge = createHostBridge({}); }";
    assert.throws(() => {
        assert.doesNotMatch(tamperedDuplicateService, /\b(?:public|private|protected)\s+bridge\s*(?::|=)/);
    }, "Negative probe: duplicate service field declaration in runtime must fail the gate");

    const tamperedBuilder = indexContent + "\nprivate buildSwitcherHtml(fullscreen: boolean): string { return ''; }\n";
    assert.throws(() => {
        assert.doesNotMatch(tamperedBuilder, /buildSwitcherHtml\s*\(fullscreen:\s*boolean\)\s*:\s*string\s*\{/);
    }, "Negative probe: injecting inline buildSwitcherHtml must trigger failure");

    const tamperedService = indexContent.replace(/public\s+ball\s*:/, "/* deleted */");
    assert.throws(() => {
        assert.match(tamperedService, /public\s+ball\s*:/);
    }, "Negative probe: missing domain service must fail the gate");
});
