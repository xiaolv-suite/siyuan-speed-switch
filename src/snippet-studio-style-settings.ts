// 小驴雷切 —— 片段工作室 Style Settings 可视化调参面板（从 snippet-studio-ui.js 按功能拆出）
// 复用 UserStyle @var/@advanced 解析能力；无 @var 时自动隐藏。宿主通过 host 注入 DOM/状态能力。
import {
    applyStyleSettingsOverrides,
    convertUsercssPlaceholdersToCssVars,
    findUsercssPlaceholders,
    normalizePickerHexColor,
    parseStyleSettingsSchema,
} from "./snippet-studio-model.js";

export interface SnippetStyleSettingsHost {
    node(tag: string, className?: string, text?: string): any;
    t(key: string): string;
    doc: Document;
    win: any;
    getDraft(): any;
    getEditorValue(): string;
    setEditorAndDraft(content: string): void;
    commitDraftHistory(): void;
    scheduleDraftHistoryCommit(): void;
    syncFields(preserve: boolean): void;
    clearPreviewTimer(): void;
    schedulePreview(delay: number): void;
    renderPreview(): void;
    setStatus(message: string, status: string): void;
    isBusy(): boolean;
    isGistWriting(): boolean;
}

export function createSnippetStyleSettingsPanel(host: SnippetStyleSettingsHost) {
    const node = host.node;
    const t = host.t;
    const doc = host.doc;
    const win = host.win;
    const styleSettingsSection = node("section", "sw-studio__style-settings");
    styleSettingsSection.setAttribute("aria-label", t("snippetStyleSettingsTitle"));
    styleSettingsSection.hidden = true;
    const styleSettingsHeader = node("div", "sw-studio__style-settings-header");
    const styleSettingsTitleWrap = node("div", "sw-studio__style-settings-title-wrap");
    const styleSettingsTitle = node("strong", "sw-studio__style-settings-title", t("snippetStyleSettingsTitle"));
    const styleSettingsCount = node("span", "sw-studio__tag sw-studio__style-settings-count");
    styleSettingsTitleWrap.append(styleSettingsTitle, styleSettingsCount);
    const styleSettingsResetBtn = node("button", "sw-studio__button is-quiet sw-studio__style-settings-reset", t("snippetStyleSettingsReset"));
    styleSettingsResetBtn.type = "button";
    styleSettingsResetBtn.dataset.action = "reset-style-settings";
    styleSettingsHeader.append(styleSettingsTitleWrap, styleSettingsResetBtn);
    const styleSettingsHint = node("p", "sw-studio__hint sw-studio__style-settings-hint", t("snippetStyleSettingsHint"));
    const stylePlaceholderBanner = node("div", "sw-studio__style-placeholder-banner");
    stylePlaceholderBanner.hidden = true;
    const stylePlaceholderText = node("div", "sw-studio__style-placeholder-text");
    const stylePlaceholderPreview = node("code", "sw-studio__style-placeholder-preview");
    const stylePlaceholderActions = node("div", "sw-studio__style-placeholder-actions");
    const stylePlaceholderConvertBtn = node("button", "sw-studio__button is-primary sw-studio__style-placeholder-convert", t("snippetStylePlaceholderConvert"));
    stylePlaceholderConvertBtn.type = "button";
    stylePlaceholderConvertBtn.dataset.action = "convert-usercss-placeholders";
    const stylePlaceholderUndoBtn = node("button", "sw-studio__button is-quiet sw-studio__style-placeholder-undo", t("snippetStylePlaceholderUndo"));
    stylePlaceholderUndoBtn.type = "button";
    stylePlaceholderUndoBtn.dataset.action = "undo-usercss-placeholders";
    stylePlaceholderUndoBtn.hidden = true;
    stylePlaceholderActions.append(stylePlaceholderConvertBtn, stylePlaceholderUndoBtn);
    stylePlaceholderBanner.append(stylePlaceholderText, stylePlaceholderPreview, stylePlaceholderActions);
    const styleSettingsList = node("div", "sw-studio__style-settings-list");
    styleSettingsSection.append(styleSettingsHeader, styleSettingsHint, stylePlaceholderBanner, styleSettingsList);
    let currentStyleSchema: any = {hasHeader: false, vars: [], values: {}};
    let currentStyleValues: any = {};
    let styleSchemaSignature = "";
    let lastPlaceholderUndo: any = null;
    const styleControlRefs = new Map();

    const applyLiveStyleSettings = (nextValues: any, commitHistory = false) => {
        const draft = host.getDraft();
        if (draft.type !== "css" || !currentStyleSchema.vars.length) return;
        currentStyleValues = {...currentStyleValues, ...nextValues};
        const updatedCss = applyStyleSettingsOverrides(draft.content, currentStyleValues, currentStyleSchema);
        if (updatedCss !== host.getEditorValue()) {
            host.setEditorAndDraft(updatedCss);
            host.syncFields(true);
            if (commitHistory) host.commitDraftHistory();
            else host.scheduleDraftHistoryCommit();
            host.clearPreviewTimer();
            host.schedulePreview(60);
        }
    };
    stylePlaceholderConvertBtn.addEventListener("click", () => {
        const draft = host.getDraft();
        if (draft.type !== "css" || !currentStyleSchema.vars.length || host.isBusy() || host.isGistWriting()) return;
        const beforeContent = draft.content;
        const result = convertUsercssPlaceholdersToCssVars(beforeContent, currentStyleSchema);
        if (!result.convertedCount || result.text === beforeContent) return;
        host.commitDraftHistory();
        lastPlaceholderUndo = {before: beforeContent, after: result.text, convertedCount: result.convertedCount};
        host.setEditorAndDraft(result.text);
        host.commitDraftHistory();
        host.syncFields(true);
        host.clearPreviewTimer();
        host.renderPreview();
        host.setStatus(t("snippetStylePlaceholderConverted").replace("{count}", String(result.convertedCount)), "ready");
    });
    stylePlaceholderUndoBtn.addEventListener("click", () => {
        if (!lastPlaceholderUndo || host.isBusy() || host.isGistWriting()) return;
        const restored = lastPlaceholderUndo.before;
        lastPlaceholderUndo = null;
        host.setEditorAndDraft(restored);
        host.commitDraftHistory();
        host.syncFields(true);
        host.clearPreviewTimer();
        host.renderPreview();
        host.setStatus(t("snippetStylePlaceholderUndone"), "ready");
    });
    styleSettingsResetBtn.addEventListener("click", () => {
        if (!currentStyleSchema.vars.length || host.isBusy()) return;
        const defaults: any = {};
        for (const v of currentStyleSchema.vars) defaults[v.name] = v.defaultValue;
        applyLiveStyleSettings(defaults, true);
        host.setStatus(t("snippetStyleSettingsResetDone") || t("snippetStyleSettingsReset"), "ready");
    });

    function syncStyleSettingsPanel() {
        const draft = host.getDraft();
        if (draft.type !== "css") {
            styleSettingsSection.hidden = true;
            stylePlaceholderBanner.hidden = true;
            lastPlaceholderUndo = null;
            return;
        }
        const parsed = parseStyleSettingsSchema(draft.content);
        currentStyleSchema = parsed;
        currentStyleValues = {...parsed.values};
        if (!parsed.vars.length) {
            styleSettingsSection.hidden = true;
            stylePlaceholderBanner.hidden = true;
            lastPlaceholderUndo = null;
            styleSchemaSignature = "";
            styleControlRefs.clear();
            styleSettingsList.replaceChildren();
            return;
        }
        styleSettingsSection.hidden = false;
        styleSettingsCount.textContent = String(parsed.vars.length);
        const placeholderInfo = findUsercssPlaceholders(draft.content, parsed);
        if (lastPlaceholderUndo && draft.content !== lastPlaceholderUndo.after) {
            lastPlaceholderUndo = null;
        }
        if (placeholderInfo.count > 0) {
            stylePlaceholderBanner.hidden = false;
            stylePlaceholderText.textContent = t("snippetStylePlaceholderNotice").replace("{count}", String(placeholderInfo.count));
            const previewSample = placeholderInfo.previewPairs.slice(0, 3).map((p) => `${p.before} → ${p.after}`).join(" · ");
            stylePlaceholderPreview.textContent = previewSample + (placeholderInfo.previewPairs.length > 3 ? " …" : "");
            stylePlaceholderPreview.hidden = !previewSample;
            stylePlaceholderConvertBtn.hidden = false;
            stylePlaceholderConvertBtn.disabled = host.isBusy() || host.isGistWriting();
            stylePlaceholderUndoBtn.hidden = true;
        } else if (lastPlaceholderUndo && draft.content === lastPlaceholderUndo.after) {
            stylePlaceholderBanner.hidden = false;
            stylePlaceholderText.textContent = t("snippetStylePlaceholderConverted").replace("{count}", String(lastPlaceholderUndo.convertedCount));
            stylePlaceholderPreview.textContent = "";
            stylePlaceholderPreview.hidden = true;
            stylePlaceholderConvertBtn.hidden = true;
            stylePlaceholderUndoBtn.hidden = false;
            stylePlaceholderUndoBtn.disabled = host.isBusy() || host.isGistWriting();
        } else {
            stylePlaceholderBanner.hidden = true;
        }
        const hasAnyOverride = parsed.vars.some((v) => String(currentStyleValues[v.name]) !== String(v.defaultValue));
        styleSettingsResetBtn.disabled = host.isBusy() || !hasAnyOverride;
        const nextSig = JSON.stringify(parsed.vars);
        if (nextSig !== styleSchemaSignature) {
            styleSchemaSignature = nextSig;
            styleControlRefs.clear();
            styleSettingsList.replaceChildren();
            for (const v of parsed.vars) {
                const row = node("div", `sw-studio__style-var is-${v.type}`);
                const labelRow = node("div", "sw-studio__style-var-head");
                const labelEl = node("label", "sw-studio__style-var-label", v.label || v.name);
                const controlId = `sw-style-var-${v.name}`;
                labelEl.setAttribute("for", controlId);
                const readout = node("span", "sw-studio__style-var-value");
                labelRow.append(labelEl, readout);

                const controlWrap = node("div", "sw-studio__style-var-control");
                let inputEl: any;
                const updateReadout = (val: any) => {
                    readout.textContent = v.unit && (v.type === "range" || v.type === "number") ? `${val}${v.unit}` : String(val);
                };
                if (v.type === "color") {
                    inputEl = node("input", "sw-studio__style-color");
                    inputEl.type = "color";
                    inputEl.value = normalizePickerHexColor(currentStyleValues[v.name]);
                    updateReadout(currentStyleValues[v.name]);
                    inputEl.addEventListener("input", () => {
                        updateReadout(inputEl.value);
                        applyLiveStyleSettings({[v.name]: inputEl.value}, false);
                    });
                    inputEl.addEventListener("change", () => applyLiveStyleSettings({[v.name]: inputEl.value}, true));
                } else if (v.type === "range") {
                    inputEl = node("input", "sw-studio__style-range");
                    inputEl.type = "range";
                    if (v.min !== undefined) inputEl.min = String(v.min);
                    if (v.max !== undefined) inputEl.max = String(v.max);
                    if (v.step !== undefined) inputEl.step = String(v.step);
                    inputEl.value = String(currentStyleValues[v.name]);
                    updateReadout(currentStyleValues[v.name]);
                    inputEl.addEventListener("input", () => {
                        updateReadout(inputEl.value);
                        applyLiveStyleSettings({[v.name]: inputEl.value}, false);
                    });
                    inputEl.addEventListener("change", () => applyLiveStyleSettings({[v.name]: inputEl.value}, true));
                } else if (v.type === "number") {
                    inputEl = node("input", "sw-studio__input sw-studio__style-number");
                    inputEl.type = "number";
                    if (v.min !== undefined) inputEl.min = String(v.min);
                    if (v.max !== undefined) inputEl.max = String(v.max);
                    if (v.step !== undefined) inputEl.step = String(v.step);
                    inputEl.value = String(currentStyleValues[v.name]);
                    updateReadout(currentStyleValues[v.name]);
                    inputEl.addEventListener("input", () => {
                        updateReadout(inputEl.value);
                        applyLiveStyleSettings({[v.name]: inputEl.value}, false);
                    });
                    inputEl.addEventListener("change", () => applyLiveStyleSettings({[v.name]: inputEl.value}, true));
                } else if (v.type === "select") {
                    inputEl = node("select", "sw-studio__select sw-studio__style-select");
                    for (const opt of v.options || []) {
                        inputEl.appendChild(new win.Option(opt.label || opt.value, opt.value));
                    }
                    inputEl.value = String(currentStyleValues[v.name]);
                    updateReadout(currentStyleValues[v.name]);
                    inputEl.addEventListener("change", () => {
                        updateReadout(inputEl.value);
                        applyLiveStyleSettings({[v.name]: inputEl.value}, true);
                    });
                } else if (v.type === "checkbox") {
                    inputEl = node("input", "sw-studio__style-checkbox");
                    inputEl.type = "checkbox";
                    inputEl.checked = currentStyleValues[v.name] === "1";
                    updateReadout(inputEl.checked ? "ON" : "OFF");
                    inputEl.addEventListener("change", () => {
                        const val = inputEl.checked ? "1" : "0";
                        updateReadout(inputEl.checked ? "ON" : "OFF");
                        applyLiveStyleSettings({[v.name]: val}, true);
                    });
                } else {
                    inputEl = node("input", "sw-studio__input sw-studio__style-text");
                    inputEl.type = "text";
                    inputEl.maxLength = 120;
                    inputEl.value = String(currentStyleValues[v.name] || "");
                    updateReadout(inputEl.value);
                    inputEl.addEventListener("input", () => {
                        updateReadout(inputEl.value);
                        applyLiveStyleSettings({[v.name]: inputEl.value}, false);
                    });
                    inputEl.addEventListener("change", () => applyLiveStyleSettings({[v.name]: inputEl.value}, true));
                }
                inputEl.id = controlId;
                inputEl.dataset.varName = v.name;
                inputEl.setAttribute("aria-label", v.label || v.name);
                inputEl.disabled = host.isBusy() || host.isGistWriting();
                controlWrap.appendChild(inputEl);
                row.append(labelRow, controlWrap);
                styleSettingsList.appendChild(row);
                styleControlRefs.set(v.name, {inputEl, readout, variable: v});
            }
        } else {
            for (const v of parsed.vars) {
                const ref: any = styleControlRefs.get(v.name);
                if (!ref) continue;
                ref.inputEl.disabled = host.isBusy() || host.isGistWriting();
                const val = String(currentStyleValues[v.name] ?? v.defaultValue);
                if (v.type === "checkbox") {
                    ref.inputEl.checked = val === "1";
                    ref.readout.textContent = ref.inputEl.checked ? "ON" : "OFF";
                } else if (v.type === "color") {
                    if (doc.activeElement !== ref.inputEl) ref.inputEl.value = normalizePickerHexColor(val);
                    ref.readout.textContent = val;
                } else {
                    if (doc.activeElement !== ref.inputEl) ref.inputEl.value = val;
                    ref.readout.textContent = v.unit && (v.type === "range" || v.type === "number") ? `${val}${v.unit}` : val;
                }
            }
        }
    }
    return {
        section: styleSettingsSection,
        syncStyleSettingsPanel,
        getState: () => ({schema: currentStyleSchema, values: currentStyleValues}),
    };
}
