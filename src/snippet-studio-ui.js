const {Dialog} = require("siyuan");
const {mountPlatformDialogTitleWrap, mountPlatformDialogCloseHint} = require("./platform-dom.js");
const {buildEditorLineNumbers, analyzeEditorBrackets} = require("./snippet-editor-model.js");
const {BUILTIN_SNIPPETS, COMMUNITY_SNIPPETS, SNIPPET_CODE_MAX, SNIPPET_BACKUP_MAX_BYTES, parseSnippetImport, filterSnippetCatalog, buildUsercssHeader, hasUsercssHeader, normalizePickerHexColor, parseStyleSettingsSchema, applyStyleSettingsOverrides, renderStyleSettingsPreviewCss, findUsercssPlaceholders, convertUsercssPlaceholdersToCssVars, createLeaveIntentCoordinator, createDraftHistory, pushDraftHistory, undoDraftHistory, redoDraftHistory, canUndoDraftHistory, canRedoDraftHistory, findDraftMatches, replaceDraftMatches, nextConflictCopyName, buildConflictCopyEntry, rememberRecentSnippet, buildSnippetBackup, normalizeSnippetBackup, diffSnippetBackup, buildSnippetRestorePlan, snippetSnapshotSignature, calculateSnippetStats, buildSnippetMetricPills} = require("./snippet-studio-model.js");
const {buildSnippetDiff, summarizeDiff, applyDiffHunks} = require("./snippet-diff.js");
const {lintSnippet} = require("./snippet-lint.js");
const {createSnippetStore} = require("./snippet-studio-host.js");
const {buildRecycleEntry, appendRecycleEntry, purgeRecycleEntry, normalizeRecycleStore, clearRecycleStore} = require("./snippet-recycle.js");
const {normalizeSnippetGroupStore, addSnippetGroup, createSnippetGroupId, renameSnippetGroup, setSnippetGroupCollapsed, removeSnippetGroup, moveSnippetToGroup, setSnippetGroupView, reconcileSnippetGroups, setSnippetMetadata, snippetMetadataSignature, projectSnippetMetadata} = require("./snippet-groups.js");
const {createSnippetPreview, resolvePreviewCapability, formatPreviewCapability, analyzeSelectorDiagnostics, analyzeCssCoverage} = require("./snippet-studio-preview.js");
const {createSnippetAIClient, selectSnippetAIContext} = require("./snippet-studio-ai.js");
const {normalizeGistSettings, maskGistToken, rememberGistLink, buildGistImportDraft, fetchGistPreview, publishGist} = require("./snippet-gist.js");
const {formatWithCursor} = require("./snippet-formatter.js");
const {planSnippetImport} = require("./snippet-import-plan.js");
const {mountSnippetStackView} = require("./snippet-stack-ui.js");
const {pushSnippetStackItem, assembleSnippetStackMarkdown} = require("./snippet-stack-model.js");
const {mountLvAiThinkingCard} = require("./libs/lv-notice-kit");

// T-6978：预览样例与探针文案共用一份构造——主编辑器实时预览与商店预览同源，
// 新增样例/探针文案只改这里（labels 缺键回落到 preview 模块的中文兜底）。
function previewLabels(t) {
    return {
        lang: t("snippetPreviewLang"), sample: t("snippetSample"), title: t("snippetSampleTitle"),
        paragraph: t("snippetSampleParagraph"), quote: t("snippetSampleQuote"), section: t("snippetSampleSection"),
        codeLabel: t("snippetSampleCode"), item: t("snippetSampleItem"), state: t("snippetSampleState"),
        progress: t("snippetSampleProgress"), reading: t("snippetSampleReading"), ready: t("snippetSampleReady"),
        writing: t("snippetSampleWriting"), draft: t("snippetSampleDraft"), button: t("snippetSampleButton"),
        probeTitle: t("snippetProbeTitle"), probeNote: t("snippetProbeNote"),
        probeH3: t("snippetProbeH3"), probeH4: t("snippetProbeH4"), probeH5: t("snippetProbeH5"), probeH6: t("snippetProbeH6"),
        probeLinksLead: t("snippetProbeLinksLead"), probeLinksAnchor: t("snippetProbeLinksAnchor"),
        probeListItem: t("snippetProbeListItem"), probeListItem2: t("snippetProbeListItem2"),
        probeTaskDone: t("snippetProbeTaskDone"), probeTaskTodo: t("snippetProbeTaskTodo"),
        probeImageAlt: t("snippetProbeImageAlt"), probeStrong: t("snippetProbeStrong"), probeEm: t("snippetProbeEm"),
        probeMark: t("snippetProbeMark"), probeDel: t("snippetProbeDel"), probeU: t("snippetProbeU"), probeKbd: t("snippetProbeKbd"),
        probeTagA: t("snippetProbeTagA"), probeTagB: t("snippetProbeTagB"), probeTagC: t("snippetProbeTagC"),
        // T-6989：内容扩展探针文案（与探针区块 buildProbeSection 的 text() 键一一对应）
        probeDocTitle: t("snippetProbeDocTitle"), probeCallout: t("snippetProbeCallout"),
        probeColumnA: t("snippetProbeColumnA"), probeColumnB: t("snippetProbeColumnB"),
        probeFormula: t("snippetProbeFormula"),
        probeAttrsLead: t("snippetProbeAttrsLead"), probeAttrsValue: t("snippetProbeAttrsValue"),
        probeDbColA: t("snippetProbeDbColA"), probeDbColB: t("snippetProbeDbColB"),
        probeDbRowA: t("snippetProbeDbRowA"), probeDbRowB: t("snippetProbeDbRowB"),
        probeMediaBlocked: t("snippetProbeMediaBlocked"),
    };
}

/** Experimental singleton view; native snippets remain the only saved copy. */
function mountSnippetStudio(root, {i18n = {}, getConfig = () => ({}), store = createSnippetStore({getSnippetSettings: () => getConfig()?.snippet}), ai = createSnippetAIClient(), session = {draft: null, baseline: null}, platform = null, onBack = () => {}, objectId = "", recycle = null, undoHistory = null, groups = null, gist = null, stack = null} = {}) {
    const doc = root.ownerDocument;
    const win = doc.defaultView;
    // Keep the locale surface statically discoverable by the repository i18n
    // gate while still allowing the UI to look up one of the fixed labels
    // below by key. There is no user-controlled key path here.
    const locale = {i18n};
    /* Static i18n discovery: locale.i18n.snippetStyleSettingsTitle locale.i18n.snippetStyleSettingsReset locale.i18n.snippetStyleSettingsResetDone locale.i18n.snippetStyleSettingsHint locale.i18n.snippetStylePlaceholderNotice locale.i18n.snippetStylePlaceholderConvert locale.i18n.snippetStylePlaceholderConverted locale.i18n.snippetStylePlaceholderUndo locale.i18n.snippetStylePlaceholderUndone locale.i18n.snippetPreviewMaximize locale.i18n.snippetEditorMaximize locale.i18n.snippetSubmit locale.i18n.snippetSubmitTitle locale.i18n.snippetSubmitGuide locale.i18n.snippetAbout locale.i18n.snippetAI locale.i18n.snippetAIIncludeCode locale.i18n.snippetAIIncludeHistory locale.i18n.snippetAIProviderInfo locale.i18n.snippetAIContextSummary locale.i18n.snippetAIContextTooLarge locale.i18n.snippetAIPermissionDenied locale.i18n.snippetAIUnavailable locale.i18n.snippetAIEndpointUnsupported locale.i18n.snippetAIGuideSelectCode locale.i18n.snippetAIGuideEmptyCode locale.i18n.snippetAIEnableCodeBtn locale.i18n.snippetAIRetry locale.i18n.snippetAICopyCandidate locale.i18n.snippetAIExportCandidate locale.i18n.snippetAICandidateStale locale.i18n.snippetAIAccept locale.i18n.snippetAIAccepted locale.i18n.snippetAICancel locale.i18n.snippetAICandidate locale.i18n.snippetAIConsent locale.i18n.snippetAIDone locale.i18n.snippetAIDiscarded locale.i18n.snippetAIExplain locale.i18n.snippetAIGenerate locale.i18n.snippetAIGenerating locale.i18n.snippetAIHint locale.i18n.snippetAIIdle locale.i18n.snippetAIReady locale.i18n.snippetAIConsentRequired locale.i18n.snippetAIGenerateHint locale.i18n.snippetAIOptimizeHint locale.i18n.snippetAIExplainHint locale.i18n.snippetAIIterateHint locale.i18n.snippetAIResultHint locale.i18n.snippetAIIterate locale.i18n.snippetAIMode locale.i18n.snippetAIOptimize locale.i18n.snippetAIPrompt locale.i18n.snippetAISend locale.i18n.snippetAIStale locale.i18n.snippetAllCategories locale.i18n.snippetAllSources locale.i18n.snippetAllTypes locale.i18n.snippetBack locale.i18n.snippetBuiltins locale.i18n.snippetBuiltinCodeDescription locale.i18n.snippetBuiltinCodeName locale.i18n.snippetBuiltinFocusDescription locale.i18n.snippetBuiltinFocusName locale.i18n.snippetBuiltinFontDescription locale.i18n.snippetBuiltinFontName locale.i18n.snippetBuiltinTableDescription locale.i18n.snippetBuiltinTableName locale.i18n.snippetBuiltinTypographyDescription locale.i18n.snippetBuiltinQuoteName locale.i18n.snippetBuiltinQuoteDescription locale.i18n.snippetBuiltinImgName locale.i18n.snippetBuiltinImgDescription locale.i18n.snippetBuiltinHeadingName locale.i18n.snippetBuiltinHeadingDescription locale.i18n.snippetBuiltinListName locale.i18n.snippetBuiltinListDescription locale.i18n.snippetBuiltinDividerName locale.i18n.snippetBuiltinDividerDescription locale.i18n.snippetBuiltinTagName locale.i18n.snippetBuiltinEyecareName locale.i18n.snippetBuiltinEyecareDescription locale.i18n.snippetBuiltinLineheightName locale.i18n.snippetBuiltinLineheightDescription locale.i18n.snippetBuiltinHiconName locale.i18n.snippetBuiltinHiconDescription locale.i18n.snippetBuiltinCardparaName locale.i18n.snippetBuiltinCardparaDescription locale.i18n.snippetBuiltinCodeThemeName locale.i18n.snippetBuiltinCodeThemeDescription locale.i18n.snippetBuiltinInlinecodeName locale.i18n.snippetBuiltinInlinecodeDescription locale.i18n.snippetBuiltinLinkName locale.i18n.snippetBuiltinLinkDescription locale.i18n.snippetBuiltinTaskName locale.i18n.snippetBuiltinTaskDescription locale.i18n.snippetBuiltinZebraName locale.i18n.snippetBuiltinZebraDescription locale.i18n.snippetBuiltinMarkName locale.i18n.snippetBuiltinMarkDescription locale.i18n.snippetBuiltinKbdName locale.i18n.snippetBuiltinKbdDescription locale.i18n.snippetBuiltinImgzoomName locale.i18n.snippetBuiltinImgzoomDescription locale.i18n.snippetBuiltinTaskdoneName locale.i18n.snippetBuiltinTaskdoneDescription locale.i18n.snippetBuiltinTheadName locale.i18n.snippetBuiltinTheadDescription locale.i18n.snippetBuiltinScrollbarName locale.i18n.snippetBuiltinScrollbarDescription locale.i18n.snippetBuiltinTagDescription locale.i18n.snippetBuiltinTypographyName locale.i18n.snippetCancelled locale.i18n.snippetCapabilities locale.i18n.snippetCapabilityAI locale.i18n.snippetCapabilityCSS locale.i18n.snippetCapabilityJS locale.i18n.snippetCapabilityScope locale.i18n.snippetCapabilityStorage locale.i18n.snippetCategory locale.i18n.snippetCategoryCode locale.i18n.snippetCategoryCustom locale.i18n.snippetCategoryFeatured locale.i18n.snippetCategoryCommunity locale.i18n.snippetCategoryFocus locale.i18n.snippetCategoryFont locale.i18n.snippetCategoryQuote locale.i18n.snippetCategoryImage locale.i18n.snippetCategoryHeading locale.i18n.snippetCategoryList locale.i18n.snippetCategoryDivider locale.i18n.snippetCategoryTag locale.i18n.snippetCategoryTheme locale.i18n.snippetCategoryLayout locale.i18n.snippetCategoryTable locale.i18n.snippetCategoryTypography locale.i18n.snippetChoose locale.i18n.snippetRecent locale.i18n.snippetClose locale.i18n.snippetCode locale.i18n.snippetBytes locale.i18n.snippetCompare locale.i18n.snippetCompareUnavailable locale.i18n.snippetConfirmDelete locale.i18n.snippetConfirmJS locale.i18n.snippetConflict locale.i18n.snippetCSS locale.i18n.snippetDarkPreview locale.i18n.snippetDelete locale.i18n.snippetDescription locale.i18n.snippetDiffDegraded locale.i18n.snippetDiffFindings locale.i18n.snippetDiffHunkToggle locale.i18n.snippetDiffMore locale.i18n.snippetDiffRoundBase locale.i18n.snippetDiffSummary locale.i18n.snippetDisable locale.i18n.snippetDisabled locale.i18n.snippetDiscard locale.i18n.snippetLeaveTitle locale.i18n.snippetLeaveMessage locale.i18n.snippetLeaveSave locale.i18n.snippetLeaveDiscard locale.i18n.snippetLeaveSaveFailed locale.i18n.snippetUndo locale.i18n.snippetRedo locale.i18n.snippetFindBar locale.i18n.snippetFindQuery locale.i18n.snippetFindReplaceTo locale.i18n.snippetFindPrev locale.i18n.snippetFindNext locale.i18n.snippetFindReplaceAll locale.i18n.snippetFindConfirm locale.i18n.snippetFindNone locale.i18n.snippetFindDone locale.i18n.snippetFormat locale.i18n.snippetFormatOnlyCss locale.i18n.snippetFormatted locale.i18n.snippetAlreadyFormatted locale.i18n.snippetImportMerge locale.i18n.snippetImportFork locale.i18n.snippetImportOverwrite locale.i18n.snippetScene locale.i18n.snippetSceneReading locale.i18n.snippetSceneTable locale.i18n.snippetSceneControls locale.i18n.snippetPreviewWidth locale.i18n.snippetWidthAuto locale.i18n.snippetWidthNarrow locale.i18n.snippetWidthMedium locale.i18n.snippetWidthWide locale.i18n.snippetConflictTitle locale.i18n.snippetConflictMessage locale.i18n.snippetConflictContinue locale.i18n.snippetConflictCopy locale.i18n.snippetConflictReload locale.i18n.snippetConflictGone locale.i18n.snippetConflictAdded locale.i18n.snippetConflictRemoved locale.i18n.snippetDraft locale.i18n.snippetUnsaved locale.i18n.snippetEnable locale.i18n.snippetEnabled locale.i18n.snippetExperimental locale.i18n.snippetExport locale.i18n.snippetBackup locale.i18n.snippetBackupHint locale.i18n.snippetFailed locale.i18n.snippetImport locale.i18n.snippetImportPackage locale.i18n.snippetImportPackageHint locale.i18n.snippetPackageImported locale.i18n.snippetImportInvalid locale.i18n.snippetImported locale.i18n.snippetInvalid locale.i18n.snippetJS locale.i18n.snippetJSPreviewUnavailable locale.i18n.snippetJSReload locale.i18n.snippetLoaded locale.i18n.snippetLoading locale.i18n.snippetMasterOff locale.i18n.snippetMasterTitle locale.i18n.snippetMasterCSS locale.i18n.snippetMasterJS locale.i18n.snippetMasterEnabled locale.i18n.snippetMasterDisabled locale.i18n.snippetMasterUnavailable locale.i18n.snippetMasterSaved locale.i18n.snippetMasterFailed locale.i18n.snippetDisabledInPublish locale.i18n.snippetDisabledInPublishHint locale.i18n.snippetOrderHint locale.i18n.snippetCascadeHint locale.i18n.snippetJSCascadeHint locale.i18n.snippetMine locale.i18n.snippetGroupNew locale.i18n.snippetMetadata locale.i18n.snippetStore locale.i18n.snippetStoreDraft locale.i18n.snippetStoreBuiltinInfo locale.i18n.snippetStoreNativeInfo locale.i18n.snippetStoreCommunity locale.i18n.snippetAlias locale.i18n.snippetTags locale.i18n.snippetSummary locale.i18n.snippetPinned locale.i18n.snippetCatalogSort locale.i18n.snippetCatalogNativeOrder locale.i18n.snippetCatalogModified locale.i18n.snippetGroupRename locale.i18n.snippetGroupDelete locale.i18n.snippetGroupView locale.i18n.snippetGroupTree locale.i18n.snippetGroupFlat locale.i18n.snippetGroupUngrouped locale.i18n.snippetGroupNamePrompt locale.i18n.snippetGroupNameInvalid locale.i18n.snippetGroupDeleteConfirm locale.i18n.snippetGroupDropHint locale.i18n.snippetGist locale.i18n.snippetGistHint locale.i18n.snippetGistToken locale.i18n.snippetGistTokenSet locale.i18n.snippetGistTokenPlaceholder locale.i18n.snippetGistSaveToken locale.i18n.snippetGistClearToken locale.i18n.snippetGistDescription locale.i18n.snippetGistUrl locale.i18n.snippetGistPublish locale.i18n.snippetGistPublishUpdate locale.i18n.snippetGistImportPreview locale.i18n.snippetGistImport locale.i18n.snippetGistPreviewLoading locale.i18n.snippetGistPreviewEmpty locale.i18n.snippetGistParseable locale.i18n.snippetGistUnparseable locale.i18n.snippetGistDiff locale.i18n.snippetGistLink locale.i18n.snippetGistPublished locale.i18n.snippetGistImported locale.i18n.snippetGistTokenRequired locale.i18n.snippetGistReplaceToken locale.i18n.snippetGistPrepareUpdate locale.i18n.snippetGistStale locale.i18n.snippetGistFailed locale.i18n.snippetGistPending locale.i18n.snippetGistUnknownNotice locale.i18n.snippetGistRecovery locale.i18n.snippetGistRecoveryTitle locale.i18n.snippetGistRecoveryMessage locale.i18n.snippetGistRecoveryConfirm locale.i18n.snippetGistRecoveryCancel locale.i18n.snippetGistRecoveryUnlocked locale.i18n.snippetMore locale.i18n.snippetName locale.i18n.snippetNew locale.i18n.snippetCopy locale.i18n.snippetCopied locale.i18n.snippetCopyEmpty locale.i18n.snippetCopyFailed locale.i18n.snippetNoResults locale.i18n.snippetPaneDraft locale.i18n.snippetPendingConfirm locale.i18n.snippetPendingUnverified locale.i18n.snippetPaneSaved locale.i18n.snippetPaneSavedEmpty locale.i18n.snippetRecycle locale.i18n.snippetRecycleClear locale.i18n.snippetRecycleClearConfirm locale.i18n.snippetRecycleEmpty locale.i18n.snippetRecycleOriginConflict locale.i18n.snippetRecycleOriginDelete locale.i18n.snippetRecycleOriginOverwrite locale.i18n.snippetRecyclePurge locale.i18n.snippetRecyclePurgeConfirm locale.i18n.snippetRecycleRestore locale.i18n.snippetRecycleRestored locale.i18n.snippetRestore locale.i18n.snippetRestoreAdd locale.i18n.snippetRestoreCancel locale.i18n.snippetRestoreConfirm locale.i18n.snippetRestoreConflict locale.i18n.snippetRestoreDelete locale.i18n.snippetRestoreDone locale.i18n.snippetRestoreEmpty locale.i18n.snippetRestoreInvalid locale.i18n.snippetRestoreKeep locale.i18n.snippetRestoreNoSelection locale.i18n.snippetRestoreOneShot locale.i18n.snippetRestorePending locale.i18n.snippetRestorePreview locale.i18n.snippetRestoreReplace locale.i18n.snippetRestoreSettings locale.i18n.snippetRestoreUndo locale.i18n.snippetRefreshExternal locale.i18n.snippetPreview locale.i18n.snippetPreviewError locale.i18n.snippetPreviewHint locale.i18n.snippetPreviewLoading locale.i18n.snippetPreviewReady locale.i18n.snippetPreviewLang locale.i18n.snippetCapabilitySceneLabel locale.i18n.snippetCapabilityWidthLabel locale.i18n.snippetCapabilityThemeLabel locale.i18n.snippetCapabilityProbeOn locale.i18n.snippetCapabilityProbeOff locale.i18n.snippetCapabilityScriptCss locale.i18n.snippetCapabilityNetwork locale.i18n.snippetCapabilitySemantics locale.i18n.snippetCapabilitySingleView locale.i18n.snippetDiagnostics locale.i18n.snippetDiagnosticsHit locale.i18n.snippetDiagnosticsMiss locale.i18n.snippetDiagnosticsUnknown locale.i18n.snippetDiagnosticsError locale.i18n.snippetDiagnosticsEmpty locale.i18n.snippetDiagnosticsTruncated locale.i18n.snippetProbeDocTitle locale.i18n.snippetProbeCallout locale.i18n.snippetProbeColumnA locale.i18n.snippetProbeColumnB locale.i18n.snippetProbeFormula locale.i18n.snippetProbeAttrsLead locale.i18n.snippetProbeAttrsValue locale.i18n.snippetProbeDbColA locale.i18n.snippetProbeDbColB locale.i18n.snippetProbeDbRowA locale.i18n.snippetProbeDbRowB locale.i18n.snippetProbeMediaBlocked locale.i18n.snippetCapabilityTokenProfile locale.i18n.snippetCapabilityTokenBaseline locale.i18n.snippetRefresh locale.i18n.snippetResetPreview locale.i18n.snippetSample locale.i18n.snippetSampleButton locale.i18n.snippetSampleCode locale.i18n.snippetSampleDraft locale.i18n.snippetSampleItem locale.i18n.snippetSampleParagraph locale.i18n.snippetSampleProgress locale.i18n.snippetSampleQuote locale.i18n.snippetSampleReading locale.i18n.snippetSampleReady locale.i18n.snippetSampleSection locale.i18n.snippetSampleState locale.i18n.snippetSampleTitle locale.i18n.snippetSampleWriting locale.i18n.snippetProbeTitle locale.i18n.snippetProbeNote locale.i18n.snippetProbeH3 locale.i18n.snippetProbeH4 locale.i18n.snippetProbeH5 locale.i18n.snippetProbeH6 locale.i18n.snippetProbeLinksLead locale.i18n.snippetProbeLinksAnchor locale.i18n.snippetProbeListItem locale.i18n.snippetProbeListItem2 locale.i18n.snippetProbeTaskDone locale.i18n.snippetProbeTaskTodo locale.i18n.snippetProbeImageAlt locale.i18n.snippetProbeStrong locale.i18n.snippetProbeEm locale.i18n.snippetProbeMark locale.i18n.snippetProbeDel locale.i18n.snippetProbeU locale.i18n.snippetProbeKbd locale.i18n.snippetProbeTagA locale.i18n.snippetProbeTagB locale.i18n.snippetProbeTagC locale.i18n.snippetSave locale.i18n.snippetSaveDisabled locale.i18n.snippetSaveFirst locale.i18n.snippetSaved locale.i18n.snippetSearch locale.i18n.snippetSelect locale.i18n.snippetSource locale.i18n.snippetStudioTitle locale.i18n.snippetSubmission locale.i18n.snippetSubmissionHint locale.i18n.snippetLines locale.i18n.snippetTimeout locale.i18n.snippetTooLarge locale.i18n.snippetType locale.i18n.snippetTypeLocked locale.i18n.snippetUnavailable locale.i18n.snippetUsercssVars locale.i18n.snippetStackTitle locale.i18n.snippetStackCaptureSelection locale.i18n.snippetStackFoldToggle locale.i18n.snippetStackClearUnpinned locale.i18n.snippetStackUndo locale.i18n.snippetStackUndoRestored locale.i18n.snippetStackPinnedSuffix locale.i18n.snippetStackTabRaw locale.i18n.snippetStackTabKey locale.i18n.snippetStackTabAction locale.i18n.snippetStackEmptyHint locale.i18n.snippetStackAssembleJournal locale.i18n.snippetStackAssembleCurrent locale.i18n.snippetStackAssembleNewDoc locale.i18n.snippetStackAssembleCopy locale.i18n.snippetStackAssembleFailed locale.i18n.snippetDuplicate locale.i18n.snippetStatsTitle locale.i18n.snippetAlreadySaved locale.i18n.snippetRestoreUndone locale.i18n.snippetLoadFailed */
    const translations = locale.i18n || {};
    const t = (key) => translations[key] || key;
    let disposed = false;
    let busy = false;
    let masterBusy = false;
    let loading = true;
    let loadFailed = false;
    let snippets = [];
    let snippetGroups = (() => {
        try { return normalizeSnippetGroupStore(groups?.load?.()); } catch (_) { return normalizeSnippetGroupStore(null); }
    })();
    let groupIdSeed = 0;
    let draft = session.draft
        ? {...session.draft, disabledInPublish: session.draft.disabledInPublish === true}
        : {id: "", name: "", type: "css", content: "", enabled: false, disabledInPublish: false};
    let baseline = session.baseline ? {...session.baseline} : null;
    let selectedSource = baseline ? "native" : "draft";
    let original = baseline ? baseline.content : draft.content;
    let revision = 0;
    let aiGeneration = 0;
    let loadGeneration = 0;
    // T-7046：导入代际——迟到文件不得覆盖读取期间变化过的草稿现场
    let importGeneration = 0;
    let previewTimer = 0;
    let stackTabBtn = null;
    let stackHandle = null;
    const resolveHostDark = () => doc.documentElement.dataset.themeMode === "dark"
        || doc.documentElement.classList.contains("b3-theme--dark")
        || Boolean(doc.body?.classList.contains("b3-theme--dark"));
    let dark = resolveHostDark();
    let darkUserOverridden = false;
    let showOriginal = false;
    // T-6960：预览场景与宽度档位（会话级，切换不触及草稿）
    let previewScene = "reading";
    let previewWidth = "auto";
    let candidate = null;
    let activeDiff = null;
    let activeHunkAccepted = [];
    let picker = null;
    let pickerRelease = () => {};
    // 选择器可能由左侧“选择片段”或顶部“组件商店”打开。关闭时恢复
    // 实际触发入口，避免商店入口误把焦点跳回另一处控件。
    let pickerOpener = null;
    let libraryFilter = "all";
    const libraryToggleBusy = new Set();
    // T-7044：目录重绘钩子——冲突副本保存成功后按现状刷新已打开的目录；
    // openPicker 注册、closePicker 摘除，picker 关闭时无渲染面可刷新
    let pickerRefresh = null;
    let pickerScrollTop = {root: 0, layout: 0};
    let aiHistory = [];
    const RESTORE_UNDO_LIMIT = 5;
    let restoreUndoStack = (() => {
        try {
            const persisted = typeof undoHistory?.load === "function"
                ? undoHistory.load()
                : (typeof recycle?.load === "function" ? recycle.load()?.restoreUndoStack : null);
            const rawList = Array.isArray(persisted) && persisted.length > 0
                ? persisted
                : (Array.isArray(session.restoreUndoStack) ? session.restoreUndoStack : (session.restoreUndo ? [session.restoreUndo] : []));
            return rawList.map((entry) => normalizeSnippetBackup(entry)).filter(Boolean).slice(-RESTORE_UNDO_LIMIT);
        } catch (_) {
            return session.restoreUndo ? [normalizeSnippetBackup(session.restoreUndo)].filter(Boolean) : [];
        }
    })();
    let restoreUndo = restoreUndoStack.length > 0 ? restoreUndoStack[restoreUndoStack.length - 1] : null;
    const persistRestoreUndoStack = () => {
        restoreUndoStack = restoreUndoStack.slice(-RESTORE_UNDO_LIMIT);
        restoreUndo = restoreUndoStack.length > 0 ? restoreUndoStack[restoreUndoStack.length - 1] : null;
        session.restoreUndo = restoreUndo;
        session.restoreUndoStack = [...restoreUndoStack];
        try {
            if (typeof undoHistory?.save === "function") undoHistory.save([...restoreUndoStack]);
        } catch (_) { /* ignore storage fallback error */ }
    };
    let lastSnapshotSignature = "";
    const refreshSnapshotSig = () => {
        lastSnapshotSignature = snippetSnapshotSignature({snippets, settings: snapshotSettings()});
    };
    const showErrorStatus = (error) => {
        if (!disposed) setStatus(errorText(error), "error");
    };
    let restoreDialog = null;
    let importPlanDialog = null;
    let importPlanCancel = null;
    let groupNameDialog = null;
    const overlayDisposables = new Set();
    const overlayKeyStack = [];
    const popOverlayKeyTarget = (t) => { const i = overlayKeyStack.indexOf(t); if (i >= 0) overlayKeyStack.splice(i, 1); };
    const pushOverlayKeyTarget = (t) => { popOverlayKeyTarget(t); overlayKeyStack.push(t); };
    const isTopOverlayKeyTarget = (t) => overlayKeyStack[overlayKeyStack.length - 1] === t;
    let gistSettings = (() => {
        try { return normalizeGistSettings(gist?.load?.()); } catch (_) { return normalizeGistSettings(null); }
    })();
    let gistPreview = null;
    let gistBusy = false;
    let gistController = null;
    let gistGeneration = 0;
    let gistSourceUrl = session.gistSourceUrl || "";
    let gistEditingToken = !gistSettings.token;
    let gistWriting = false;
    let gistWriteMode = "create";
    let gistWritePending = session.gistWritePending?.status === "unknown"
        && ["create", "update"].includes(session.gistWritePending.mode)
        ? {status: "unknown", mode: session.gistWritePending.mode} : null;
    if (gistWritePending) session.gistWritePending = {...gistWritePending};
    else delete session.gistWritePending;
    function rememberUnknownGistWrite(mode) {
        gistWritePending = {status: "unknown", mode: mode === "update" ? "update" : "create"};
        // This session marker contains no token or snippet contents. Keeping it
        // in the studio session prevents a remount from blindly replaying a write.
        session.gistWritePending = {...gistWritePending};
    }
    function clearUnknownGistWrite() {
        gistWritePending = null;
        delete session.gistWritePending;
    }
    const initialSnippetSettings = getConfig()?.snippet;
    let masterFlags = {
        enabledCSS: typeof initialSnippetSettings?.enabledCSS === "boolean" ? initialSnippetSettings.enabledCSS : null,
        enabledJS: typeof initialSnippetSettings?.enabledJS === "boolean" ? initialSnippetSettings.enabledJS : null,
    };
    // Signature snapshots require concrete booleans even in a test host or an
    // older host that does not expose master flags yet. Unknown flags preserve
    // the model's neutral default so catalog writes can still be confirmed.
    const snapshotSettings = () => ({
        enabledCSS: masterFlags.enabledCSS !== false,
        enabledJS: masterFlags.enabledJS !== false,
    });
    root.classList.add("sw-studio", "sw-platform-surface", "sw-platform-surface--studio");
    root.dataset.swSurface = "studio";
    const node = (tag, className = "", text = "") => {
        const element = doc.createElement(tag);
        element.className = className;
        if (text) element.textContent = text;
        return element;
    };
    const action = (key, callback, kind = "") => {
        const button = node("button", `sw-studio__button ${kind}`, t(key));
        button.type = "button";
        button.addEventListener("click", callback);
        return button;
    };
    const select = (key, choices) => {
        const input = node("select", "sw-studio__select");
        input.setAttribute("aria-label", t(key));
        for (const [value, label] of choices) input.appendChild(new win.Option(t(label), value));
        return input;
    };
    const header = node("header", "sw-studio__header");
    const heading = node("div", "sw-studio__header-copy");
    const titleLine = node("div", "sw-studio__header-title-line");
    titleLine.append(node("strong", "sw-studio__title", t("snippetStudioTitle")), node("span", "sw-studio__badge", t("snippetExperimental")));
    const metricsBar = node("div", "sw-studio__metrics-pills");
    metricsBar.setAttribute("role", "toolbar");
    metricsBar.setAttribute("aria-label", t("snippetStatsTitle") || "代码片段统计");
    titleLine.append(metricsBar);
    const headerContext = node("span", "sw-studio__header-context");
    const headerState = node("span", "sw-studio__state-badge");
    headerState.setAttribute("role", "status");
    headerState.setAttribute("aria-live", "polite");
    headerState.setAttribute("aria-atomic", "true");
    heading.append(titleLine, headerContext);
    const headerActions = node("div", "sw-studio__header-actions");
    // R4 的头部只突出当前状态、返回和主动作。备份/恢复属于片段数据治理，
    // 是新增的低频动作，收进二级菜单，避免与返回和保存争夺首屏权重。
    const dataMenu = node("details", "sw-studio__data-menu");
    const dataMenuSummary = node("summary", "sw-studio__data-menu-summary", t("snippetMore"));
    const dataMenuActions = node("div", "sw-studio__data-menu-actions");
    const closeDataMenu = () => { dataMenu.open = false; };
    const backButton = action("snippetBack", () => guardLeave(() => onBack(true)));
    const headerStoreButton = node("button", "sw-studio__button sw-studio__header-store-btn", `✨ 片段商店 · 链滴精选 (${COMMUNITY_SNIPPETS.length + BUILTIN_SNIPPETS.length})`);
    headerStoreButton.type = "button";
    headerStoreButton.title = `浏览 ${COMMUNITY_SNIPPETS.length} 款链滴社区名作与 ${BUILTIN_SNIPPETS.length} 款官方精选美化片段`;
    headerStoreButton.setAttribute("aria-label", "打开片段商店与链滴社区精选");
    headerStoreButton.addEventListener("click", () => openPicker(true));
    const backupButton = action("snippetBackup", () => { closeDataMenu(); void exportBackup(); }, "is-quiet");
    const restoreButton = action("snippetRestore", () => { closeDataMenu(); restoreInput.click(); }, "is-quiet");
    const restoreUndoButton = action("snippetRestoreUndo", () => { closeDataMenu(); void undoRestore(); }, "is-quiet");
    dataMenuActions.append(backupButton, restoreButton, restoreUndoButton);
    dataMenu.append(dataMenuSummary, dataMenuActions);
    headerActions.append(headerState, headerStoreButton, dataMenu, backButton);
    header.append(heading, headerActions);
    const layout = node("div", "sw-studio__layout");
    // R4 桌面原型保留片段目录；窄容器继续使用 picker，避免挤压编辑器和 AI rail。
    const library = node("aside", "sw-studio__library");
    library.setAttribute("aria-label", t("snippetChoose"));
    const libraryHeader = node("div", "sw-studio__library-header");
    const libraryTitle = node("strong", "sw-studio__library-title", t("snippetChoose"));
    const libraryCount = node("span", "sw-studio__library-count");
    const storeBannerBtn = node("button", "b3-button b3-button--text sw-studio__store-banner-btn", "✨ 预设商店");
    storeBannerBtn.type = "button";
    storeBannerBtn.title = `浏览 ${COMMUNITY_SNIPPETS.length + BUILTIN_SNIPPETS.length} 款思源官方与链滴社区精选美化片段并一键应用`;
    storeBannerBtn.setAttribute("aria-label", "预设片段商店");
    storeBannerBtn.addEventListener("click", () => openPicker(true));
    libraryHeader.append(libraryTitle, libraryCount, storeBannerBtn);
    const librarySearch = node("input", "sw-studio__input sw-studio__library-search");
    librarySearch.placeholder = t("snippetSearch");
    librarySearch.setAttribute("aria-label", t("snippetSearch"));
    const libraryFilters = node("div", "sw-studio__library-filters");
    const libraryFilterButtons = new Map();
    for (const [value, labelKey] of [["all", "snippetAllTypes"], ["css", "snippetCSS"], ["js", "snippetJS"], ["recent", "snippetRecent"]]) {
        const filter = node("button", "sw-studio__library-filter", t(labelKey));
        filter.type = "button";
        filter.dataset.libraryFilter = value;
        filter.setAttribute("aria-pressed", String(value === libraryFilter));
        filter.addEventListener("click", () => {
            libraryFilter = value;
            renderLibrary();
        });
        libraryFilterButtons.set(value, filter);
        libraryFilters.appendChild(filter);
    }
    const libraryList = node("div", "sw-studio__library-list");
    let librarySearchTimer = null;
    librarySearch.addEventListener("input", (event) => {
        if (librarySearchTimer !== null) clearTimeout(librarySearchTimer);
        if (event && event.isTrusted === false) {
            renderLibrary();
            return;
        }
        librarySearchTimer = setTimeout(() => {
            librarySearchTimer = null;
            renderLibrary();
        }, 100);
    });
    library.append(libraryHeader, librarySearch, libraryFilters, libraryList);
    const main = node("main", "sw-studio__main");
    let previewMaximized = false;
    let editorMaximized = false;
    const expandPreviewButton = node("button", "sw-studio__button is-quiet", "⤢");
    expandPreviewButton.type = "button";
    expandPreviewButton.title = t("snippetPreviewMaximize");
    expandPreviewButton.setAttribute("aria-label", t("snippetPreviewMaximize"));
    const expandEditorButton = node("button", "sw-studio__button is-quiet", "⤢");
    expandEditorButton.type = "button";
    expandEditorButton.title = t("snippetEditorMaximize");
    expandEditorButton.setAttribute("aria-label", t("snippetEditorMaximize"));
    const updateMainLayoutModes = () => {
        main.classList.toggle("is-preview-maximized", previewMaximized);
        main.classList.toggle("is-editor-maximized", editorMaximized);
        expandPreviewButton.setAttribute("aria-pressed", String(previewMaximized));
        expandPreviewButton.textContent = previewMaximized ? "⤡" : "⤢";
        expandEditorButton.setAttribute("aria-pressed", String(editorMaximized));
        expandEditorButton.textContent = editorMaximized ? "⤡" : "⤢";
    };
    expandPreviewButton.addEventListener("click", () => {
        previewMaximized = !previewMaximized;
        if (previewMaximized) editorMaximized = false;
        updateMainLayoutModes();
    });
    expandEditorButton.addEventListener("click", () => {
        editorMaximized = !editorMaximized;
        if (editorMaximized) previewMaximized = false;
        updateMainLayoutModes();
    });
    const previewSection = node("section", "sw-studio__preview-section");
    const previewToolbar = node("div", "sw-studio__section-bar");
    const previewLead = node("div", "sw-studio__section-lead");
    const previewTitle = node("h2", "sw-studio__section-title", t("snippetPreview"));
    const previewType = node("span", "sw-studio__tag");
    const previewState = node("span", "sw-studio__state-badge is-loading", t("snippetPreviewLoading"));
    previewLead.append(previewTitle, previewType, previewState);
    const compareButton = action("snippetCompare", () => { showOriginal = !showOriginal; compareButton.setAttribute("aria-pressed", String(showOriginal)); renderPreview(); });
    compareButton.setAttribute("aria-pressed", "false");
    const themeButton = action("snippetDarkPreview", () => { darkUserOverridden = true; dark = !dark; themeButton.setAttribute("aria-pressed", String(dark)); renderPreview(); });
    themeButton.setAttribute("aria-pressed", String(dark));
    const themeObserver = typeof MutationObserver === "function"
        ? new MutationObserver(() => {
            if (disposed || darkUserOverridden) return;
            const nextDark = resolveHostDark();
            if (nextDark !== dark) {
                dark = nextDark;
                themeButton.setAttribute("aria-pressed", String(dark));
                renderPreview();
            }
        })
        : null;
    if (themeObserver && doc.documentElement) {
        themeObserver.observe(doc.documentElement, {attributes: true, attributeFilter: ["data-theme-mode", "class"]});
    }
    // T-7022：「运行 JavaScript」按钮已移除（T-6996 JS 维持 blocked，执行能力在
    // 预览模块层封死）——按钮的存在本身构成执行暗示；不可用提示保留在预览提示行
    // 与五条能力说明中。
    const stopButton = action("snippetResetPreview", () => renderPreview());
    // T-6960：场景与宽度选择——固定白名单场景 + 有限宽度档位，宽度不足回退单视图
    const sceneSelect = select("snippetScene", [["reading", "snippetSceneReading"], ["table", "snippetSceneTable"], ["controls", "snippetSceneControls"]]);
    sceneSelect.addEventListener("change", () => { previewScene = sceneSelect.value; renderPreview(); });
    const widthSelect = select("snippetPreviewWidth", [["auto", "snippetWidthAuto"], ["narrow", "snippetWidthNarrow"], ["medium", "snippetWidthMedium"], ["wide", "snippetWidthWide"]]);
    widthSelect.addEventListener("change", () => { previewWidth = widthSelect.value; renderPreview(); });
    previewToolbar.append(previewLead, compareButton, themeButton, sceneSelect, widthSelect, stopButton, expandPreviewButton);
    const previewShell = node("div", "sw-studio__preview");
    // T-7022：双栏预览——左=已保存版本效果（显式渲染保存代码，不冒用 baseline 原始
    // 样例标志），右=当前草稿效果；两栏共享场景/宽度/主题观察环境；窄容器降级为
    // 单栏（compareButton 切换，沿用 showOriginal 语义）；无基线时左栏明确空态。
    const previewDual = node("div", "sw-studio__preview-dual");
    const savedPane = node("section", "sw-studio__preview-pane sw-studio__preview-pane--saved");
    savedPane.tabIndex = 0;
    savedPane.setAttribute("role", "region");
    savedPane.setAttribute("aria-label", t("snippetPaneSaved"));
    const savedPaneHead = node("div", "sw-studio__preview-pane-head");
    savedPaneHead.append(node("span", "sw-studio__preview-pane-label", t("snippetPaneSaved")));
    const savedCanvas = node("div", "sw-studio__preview-canvas sw-studio__preview-canvas--saved");
    const savedEmpty = node("p", "sw-studio__preview-pane-empty", t("snippetPaneSavedEmpty"));
    savedPane.append(savedPaneHead, savedCanvas, savedEmpty);
    const draftPane = node("section", "sw-studio__preview-pane sw-studio__preview-pane--draft");
    draftPane.tabIndex = 0;
    draftPane.setAttribute("role", "region");
    draftPane.setAttribute("aria-label", t("snippetPaneDraft"));
    const draftPaneHead = node("div", "sw-studio__preview-pane-head");
    draftPaneHead.append(node("span", "sw-studio__preview-pane-label", t("snippetPaneDraft")));
    const previewContainer = node("div", "sw-studio__preview-canvas");
    draftPane.append(draftPaneHead, previewContainer);
    const handlePaneScroll = (pane, target) => {
        pane.addEventListener("keydown", (e) => {
            if (e.target !== pane) return;
            if (e.key === "ArrowDown") { e.preventDefault(); target.scrollTop += 40; }
            else if (e.key === "ArrowUp") { e.preventDefault(); target.scrollTop -= 40; }
            else if (e.key === "PageDown") { e.preventDefault(); target.scrollTop += 200; }
            else if (e.key === "PageUp") { e.preventDefault(); target.scrollTop -= 200; }
        });
    };
    handlePaneScroll(savedPane, savedCanvas);
    handlePaneScroll(draftPane, previewContainer);

    let previewZoomLevel = 1.0;
    const applyPreviewZoom = (zoom) => {
        previewZoomLevel = Math.min(2.0, Math.max(0.5, Math.round(zoom * 100) / 100));
        previewDual.style.setProperty("--sw-preview-zoom", String(previewZoomLevel));
        const draftIframe = previewContainer.querySelector("iframe");
        const savedIframe = savedCanvas.querySelector("iframe");
        [draftIframe, savedIframe].forEach((f) => {
            if (f) {
                f.style.transform = previewZoomLevel === 1.0 ? "none" : `scale(${previewZoomLevel})`;
                f.style.transformOrigin = "top center";
            }
        });
        if (previewZoomLevel === 1.0) {
            previewReceipt.removeAttribute("data-zoom");
        } else {
            previewReceipt.setAttribute("data-zoom", `${Math.round(previewZoomLevel * 100)}%`);
        }
    };
    previewSection.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && !e.altKey) {
            if (e.key === "=" || e.key === "+") {
                e.preventDefault();
                e.stopPropagation();
                applyPreviewZoom(previewZoomLevel + 0.1);
                return;
            }
            if (e.key === "-" || e.key === "_") {
                e.preventDefault();
                e.stopPropagation();
                applyPreviewZoom(previewZoomLevel - 0.1);
                return;
            }
            if (e.key === "0") {
                e.preventDefault();
                e.stopPropagation();
                applyPreviewZoom(1.0);
                return;
            }
        }
    });
    const previewLoading = node("div", "sw-studio__preview-loading");
    previewLoading.append(node("span", "sw-studio__spinner"), node("span", "", t("snippetPreviewLoading")));
    previewDual.append(savedPane, draftPane);
    previewDual.dataset.view = "dual";
    previewShell.append(previewDual, previewLoading);
    const previewHint = node("p", "sw-studio__hint", t("snippetPreviewHint"));
    // T-6987：能力回执行——场景/宽度/主题/探针/脚本/网络/语义边界每次预览如实呈现。
    const previewReceipt = node("div", "sw-studio__preview-receipt");
    previewReceipt.setAttribute("role", "status");
    previewReceipt.setAttribute("aria-live", "polite");
    // T-6988：CSS 覆盖诊断——命中/可能未命中/未知三态与错误行列，原生 details 折叠。
    const diagnosticsDetails = node("details", "sw-studio__diagnostics");
    const diagnosticsSummary = node("summary", "sw-studio__diagnostics-summary");
    const diagnosticsBody = node("div", "sw-studio__diagnostics-body");
    diagnosticsDetails.append(diagnosticsSummary, diagnosticsBody);
    diagnosticsDetails.hidden = true;
    previewSection.append(previewToolbar, previewReceipt, previewShell, previewHint, diagnosticsDetails);
    const lower = node("div", "sw-studio__lower");
    const details = node("section", "sw-studio__details");
    const detailsTitle = node("h2", "sw-studio__section-title", t("snippetAbout"));
    const selection = node("div", "sw-studio__selection");
    const selectionTop = node("div", "sw-studio__selection-top");
    const selectionName = node("strong", "sw-studio__selection-name");
    const selectionType = node("span", "sw-studio__catalog-kind");
    const selectionStatus = node("span", "sw-studio__state-badge");
    const selectionMeta = node("span", "sw-studio__selection-meta");
    selectionTop.append(selectionName, selectionType, selectionStatus);
    selection.append(selectionTop, selectionMeta);
    const orderMeta = node("p", "sw-studio__hint sw-studio__order-meta");
    const cascadeHint = node("p", "sw-studio__hint sw-studio__cascade-hint");
    const description = node("p", "sw-studio__description", t("snippetDescription"));
    // T-6908：三条安全边界必须始终可见，而不是散落在按钮 title 或选中 JS 后才出现的提示里。
    const capabilities = node("ul", "sw-studio__capabilities");
    capabilities.setAttribute("aria-label", t("snippetCapabilities"));
    for (const [capability, label] of [["css", "snippetCapabilityCSS"], ["js", "snippetCapabilityJS"], ["ai", "snippetCapabilityAI"], ["scope", "snippetCapabilityScope"], ["storage", "snippetCapabilityStorage"]]) {
        const item = node("li", "sw-studio__capability", t(label));
        item.dataset.capability = capability;
        capabilities.appendChild(item);
    }
    const nameLabel = node("label", "sw-studio__field", t("snippetName"));
    const nameInput = node("input", "sw-studio__input");
    nameInput.maxLength = 120;
    nameInput.setAttribute("aria-label", t("snippetName"));
    nameLabel.appendChild(nameInput);
    const typeSelect = select("snippetType", [["css", "snippetCSS"], ["js", "snippetJS"]]);
    const typeNote = node("p", "sw-studio__hint", t("snippetTypeLocked"));
    typeNote.hidden = true;
    const state = node("div", "sw-studio__state");
    const publishField = node("label", "sw-studio__check-field");
    const publishInput = node("input", "sw-studio__check");
    publishInput.type = "checkbox";
    publishInput.setAttribute("aria-label", t("snippetDisabledInPublish"));
    publishInput.addEventListener("change", changed);
    publishField.append(publishInput, node("span", "", t("snippetDisabledInPublish")));
    const publishHint = node("p", "sw-studio__hint", t("snippetDisabledInPublishHint"));
    const saveButton = action("snippetSaveDisabled", () => void mutate("save"), "is-primary");
    const toggleButton = action("snippetEnable", () => void mutate("toggle"), "is-secondary");
    const deleteButton = action("snippetDelete", () => void mutate("delete"), "is-danger");
    const exportButton = action("snippetExport", () => {
        // T-6912/T-6923：CSS 导出加 usercss 互通头（Stylus 可直接安装）；
        // 已带变量头的样式不叠加第二份头。JS 导出保持原样。
        const needsHeader = draft.type === "css" && !hasUsercssHeader(draft.content);
        const payload = needsHeader ? `${buildUsercssHeader(draft.name)}\n\n${draft.content}` : draft.content;
        download(`${draft.name || "snippet"}.${draft.type}`, payload, "text/plain");
        setStatus((t("snippetExportDone") || "已导出代码片段：{name}").replace("{name}", draft.name || "snippet"), "ready");
    }, "is-quiet");
    const submissionButton = action("snippetSubmission", () => {
        const packet = {schemaVersion: 1, status: "unreviewed", name: draft.name, type: draft.type, content: draft.content, description: "", author: "", license: "", testedWith: "", effects: [], enabled: false};
        download("snippet-submission.json", JSON.stringify(packet, null, 2), "application/json");
        setStatus(t("snippetSubmissionHint"), "ready");
    }, "is-quiet");
    const commands = node("div", "sw-studio__commands");
    commands.append(toggleButton, deleteButton, exportButton, submissionButton);
    const masterSection = node("section", "sw-studio__master-section");
    const masterTitle = node("strong", "sw-studio__master-title", t("snippetMasterTitle"));
    const masterHint = node("p", "sw-studio__hint", t("snippetCascadeHint"));
    const masterControls = node("div", "sw-studio__master-controls");
    const masterButtons = {};
    for (const [type, labelKey] of [["css", "snippetMasterCSS"], ["js", "snippetMasterJS"]]) {
        const button = node("button", "sw-studio__master-toggle");
        button.type = "button";
        button.dataset.masterType = type;
        button.addEventListener("click", () => void toggleMaster(type));
        masterButtons[type] = {button, labelKey};
        masterControls.appendChild(button);
    }
    masterSection.append(masterTitle, masterHint, masterControls);
    const gistSection = node("details", "sw-studio__gist");
    const gistTitle = node("summary", "sw-studio__master-title", t("snippetGist"));
    const gistHint = node("p", "sw-studio__hint", t("snippetGistHint"));
    const gistTokenLabel = node("label", "sw-studio__field", t("snippetGistToken"));
    const gistTokenInput = node("input", "sw-studio__input");
    gistTokenInput.type = "password";
    gistTokenInput.autocomplete = "off";
    gistTokenInput.spellcheck = false;
    gistTokenInput.maxLength = 512;
    gistTokenInput.placeholder = t("snippetGistTokenPlaceholder");
    gistTokenInput.setAttribute("aria-label", t("snippetGistToken"));
    gistTokenLabel.appendChild(gistTokenInput);
    const gistTokenState = node("span", "sw-studio__hint");
    const gistTokenActions = node("div", "sw-studio__commands");
    const gistSaveTokenButton = action("snippetGistSaveToken", () => {
        const token = gistTokenInput.value.trim();
        const next = normalizeGistSettings({...readGistSettings(), token});
        if (!next.token) { setStatus(t("snippetGistTokenRequired"), "error"); return; }
        if (!persistGistSettings(next)) return;
        gistEditingToken = false;
        gistTokenInput.value = "";
        syncGistFields();
        setStatus(t("snippetGistTokenSet"), "ready");
    }, "is-quiet");
    const gistClearTokenButton = action("snippetGistClearToken", () => {
        if (!persistGistSettings({...readGistSettings(), token: ""})) return;
        gistEditingToken = true;
        gistTokenInput.value = "";
        syncGistFields();
        setStatus(t("snippetGistClearToken"), "ready");
    }, "is-quiet");
    const gistReplaceTokenButton = action("snippetGistReplaceToken", () => {
        gistEditingToken = true;
        syncGistFields();
        gistTokenInput.focus();
    }, "is-quiet");
    gistTokenActions.append(gistSaveTokenButton, gistReplaceTokenButton, gistClearTokenButton);
    const gistDescriptionInput = node("input", "sw-studio__input");
    gistDescriptionInput.maxLength = 256;
    gistDescriptionInput.setAttribute("aria-label", t("snippetGistDescription"));
    const gistDescriptionLabel = node("label", "sw-studio__field", t("snippetGistDescription"));
    gistDescriptionLabel.appendChild(gistDescriptionInput);
    const gistUrlInput = node("input", "sw-studio__input");
    gistUrlInput.type = "url";
    gistUrlInput.maxLength = 256;
    gistUrlInput.placeholder = "https://gist.github.com/...";
    gistUrlInput.setAttribute("aria-label", t("snippetGistUrl"));
    const gistUrlLabel = node("label", "sw-studio__field", t("snippetGistUrl"));
    gistUrlLabel.appendChild(gistUrlInput);
    gistUrlInput.value = gistSettings.links[draft.id] || gistSourceUrl;
    gistUrlInput.addEventListener("input", () => {
        cancelGistRequest(false);
        gistPreview = null;
        gistPreviewBox.replaceChildren();
        syncGistFields();
    });
    const gistActions = node("div", "sw-studio__commands");
    const gistPublishButton = action("snippetGistPublish", () => { void publishCurrentGist(); }, "is-primary");
    const gistUpdateButton = action("snippetGistPublishUpdate", () => { void publishCurrentGist(true); }, "is-secondary");
    const gistPreviewButton = action("snippetGistImportPreview", () => { void previewGistImport(); }, "is-quiet");
    const gistCancelButton = action("snippetAICancel", () => cancelGistRequest(), "is-quiet");
    const gistRecoverButton = action("snippetGistRecovery", () => openGistRecoveryDialog(), "is-quiet");
    gistRecoverButton.hidden = true;
    const gistPendingNotice = node("p", "sw-studio__hint is-warning", t("snippetGistUnknownNotice"));
    gistPendingNotice.setAttribute("role", "alert");
    gistPendingNotice.hidden = true;
    gistActions.append(gistPublishButton, gistUpdateButton, gistPreviewButton, gistCancelButton, gistRecoverButton);
    const gistPreviewBox = node("div", "sw-studio__gist-preview");
    gistSection.append(gistTitle, gistHint, gistTokenLabel, gistTokenState, gistTokenActions, gistDescriptionLabel, gistUrlLabel, gistActions, gistPendingNotice, gistPreviewBox);
    // Keep the original core append contract stable for host wiring audits; optional
    // controls are inserted around that stable spine so the details panel remains
    // ordered without forcing every consumer to understand the newer fields.
    details.append(detailsTitle, selection, nameLabel, typeSelect, typeNote, state, commands, description, capabilities);
    // 思源版 Style Settings 可视化调参面板：复用 UserStyle @var/@advanced 解析能力，无 @var 时自动隐藏。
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
    let currentStyleSchema = {hasHeader: false, vars: [], values: {}};
    let currentStyleValues = {};
    let styleSchemaSignature = "";
    let lastPlaceholderUndo = null;
    const styleControlRefs = new Map();
    const applyLiveStyleSettings = (nextValues, commitHistory = false) => {
        if (draft.type !== "css" || !currentStyleSchema.vars.length) return;
        currentStyleValues = {...currentStyleValues, ...nextValues};
        const updatedCss = applyStyleSettingsOverrides(draft.content, currentStyleValues, currentStyleSchema);
        if (updatedCss !== editor.value) {
            editor.value = updatedCss;
            revision += 1;
            draft = {...draft, content: updatedCss};
            syncFields(true);
            if (commitHistory) commitDraftHistory();
            else scheduleDraftHistoryCommit();
            clearTimeout(previewTimer);
            previewTimer = win.setTimeout(() => renderPreview(), 60);
        }
    };
    stylePlaceholderConvertBtn.addEventListener("click", () => {
        if (draft.type !== "css" || !currentStyleSchema.vars.length || busy || gistWriting) return;
        const beforeContent = draft.content;
        const result = convertUsercssPlaceholdersToCssVars(beforeContent, currentStyleSchema);
        if (!result.convertedCount || result.text === beforeContent) return;
        commitDraftHistory();
        lastPlaceholderUndo = {before: beforeContent, after: result.text, convertedCount: result.convertedCount};
        editor.value = result.text;
        revision += 1;
        draft = {...draft, content: result.text};
        commitDraftHistory();
        syncFields(true);
        clearTimeout(previewTimer);
        renderPreview();
        setStatus(t("snippetStylePlaceholderConverted").replace("{count}", String(result.convertedCount)), "ready");
    });
    stylePlaceholderUndoBtn.addEventListener("click", () => {
        if (!lastPlaceholderUndo || busy || gistWriting) return;
        const restored = lastPlaceholderUndo.before;
        lastPlaceholderUndo = null;
        editor.value = restored;
        revision += 1;
        draft = {...draft, content: restored};
        commitDraftHistory();
        syncFields(true);
        clearTimeout(previewTimer);
        renderPreview();
        setStatus(t("snippetStylePlaceholderUndone"), "ready");
    });
    styleSettingsResetBtn.addEventListener("click", () => {
        if (!currentStyleSchema.vars.length || busy) return;
        const defaults = {};
        for (const v of currentStyleSchema.vars) defaults[v.name] = v.defaultValue;
        applyLiveStyleSettings(defaults, true);
        setStatus(t("snippetStyleSettingsResetDone") || t("snippetStyleSettingsReset"), "ready");
    });
    function syncStyleSettingsPanel() {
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
            stylePlaceholderConvertBtn.disabled = busy || gistWriting;
            stylePlaceholderUndoBtn.hidden = true;
        } else if (lastPlaceholderUndo && draft.content === lastPlaceholderUndo.after) {
            stylePlaceholderBanner.hidden = false;
            stylePlaceholderText.textContent = t("snippetStylePlaceholderConverted").replace("{count}", String(lastPlaceholderUndo.convertedCount));
            stylePlaceholderPreview.textContent = "";
            stylePlaceholderPreview.hidden = true;
            stylePlaceholderConvertBtn.hidden = true;
            stylePlaceholderUndoBtn.hidden = false;
            stylePlaceholderUndoBtn.disabled = busy || gistWriting;
        } else {
            stylePlaceholderBanner.hidden = true;
        }
        const hasAnyOverride = parsed.vars.some((v) => String(currentStyleValues[v.name]) !== String(v.defaultValue));
        styleSettingsResetBtn.disabled = busy || !hasAnyOverride;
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
                let inputEl;
                const updateReadout = (val) => {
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
                inputEl.disabled = busy || gistWriting;
                controlWrap.appendChild(inputEl);
                row.append(labelRow, controlWrap);
                styleSettingsList.appendChild(row);
                styleControlRefs.set(v.name, {inputEl, readout, variable: v});
            }
        } else {
            for (const v of parsed.vars) {
                const ref = styleControlRefs.get(v.name);
                if (!ref) continue;
                ref.inputEl.disabled = busy || gistWriting;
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
    details.appendChild(styleSettingsSection);
    const metadataDetails = node("details", "sw-studio__metadata");
    metadataDetails.appendChild(node("summary", "", t("snippetMetadata")));
    const metadataInputs = {};
    for (const [key, label, max] of [["alias", "snippetAlias", 64], ["tags", "snippetTags", 263], ["summary", "snippetSummary", 256]]) {
        const field = node("label", "sw-studio__ai-field", t(label));
        const input = node("input", "sw-studio__input");
        input.maxLength = max;
        input.setAttribute("aria-label", t(label));
        field.appendChild(input);
        metadataInputs[key] = input;
        metadataDetails.appendChild(field);
    }
    const pinnedField = node("label", "sw-studio__consent", t("snippetPinned"));
    metadataInputs.pinned = node("input");
    metadataInputs.pinned.type = "checkbox";
    metadataInputs.pinned.setAttribute("aria-label", t("snippetPinned"));
    pinnedField.prepend(metadataInputs.pinned);
    metadataDetails.appendChild(pinnedField);
    details.appendChild(metadataDetails);
    function readMetadataFields() {
        return {alias: metadataInputs.alias.value, tags: metadataInputs.tags.value.split(/[,，]/),
            summary: metadataInputs.summary.value, pinned: metadataInputs.pinned.checked};
    }
    function syncMetadataFields() {
        const value = session.metadata || (baseline ? snippetGroups.metadata?.entries.find((entry) => entry.snippetId === baseline.id) || {} : {});
        metadataInputs.alias.value = value.alias || "";
        metadataInputs.tags.value = (value.tags || []).join(", ");
        metadataInputs.summary.value = value.summary || "";
        metadataInputs.pinned.checked = value.pinned === true;
    }
    function persistSnippetMetadata(snippetId, value) {
        if (!groups && !value.alias && !value.summary && !value.tags?.some((tag) => tag.trim()) && !value.pinned) return true;
        const next = setSnippetMetadata(snippetGroups, snippetId, {...value, modifiedAt: Date.now()});
        try {
            if (typeof groups?.save !== "function") throw new Error(t("snippetUnavailable"));
            groups.save(next);
            snippetGroups = next;
            pickerRefresh?.();
            return true;
        } catch (error) { setStatus(errorText(error), "error"); return false; }
    }
    for (const input of Object.values(metadataInputs)) {
        input.addEventListener("input", () => {
            session.metadata = readMetadataFields();
            syncFields(true);
        });
        input.addEventListener("change", () => {
            session.metadata = readMetadataFields();
            if (baseline && persistSnippetMetadata(baseline.id, session.metadata)) session.metadata = null;
            syncFields(true);
        });
    }
    details.insertBefore(orderMeta, nameLabel);
    details.insertBefore(cascadeHint, nameLabel);
    details.insertBefore(publishField, commands);
    details.insertBefore(publishHint, commands);
    details.insertBefore(masterSection, description);
    details.insertBefore(gistSection, description);
    const editorSection = node("section", "sw-studio__editor-section");
    // T-6959：查找条状态（声明须先于 DOM 构建；逻辑函数声明提升，见后）
    let findBar = null;
    let findQueryInput = null;
    let findReplaceInput = null;
    let findCountLabel = null;
    let findMatches = [];
    let findCursor = -1;
    const composingFindInputs = new Set();
    let replaceArmed = false;
    const editorBar = node("div", "sw-studio__section-bar");
    const editorLead = node("div", "sw-studio__section-lead");
    const editorTitle = node("h2", "sw-studio__section-title", t("snippetCode"));
    const editorMeta = node("span", "sw-studio__editor-meta");
    editorLead.append(editorTitle, editorMeta);
    // T-6957：编辑区局部撤销/重做（可用态在 syncFields 按草稿历史同步）
    const draftUndoButton = action("snippetUndo", () => undoDraft());
    const draftRedoButton = action("snippetRedo", () => redoDraft());
    // T-7144/T-7300：吸收 TCOTC/snippets 的格式化理念，落地 0 依赖极速代码排版
    function formatCurrentDraft() {
        if (!draft || draft.type !== "css") {
            setStatus(t("snippetFormatOnlyCss"), "warn");
            return;
        }
        const currentCode = editor.value || "";
        if (!currentCode.trim()) return;
        const startPos = editor.selectionStart || 0;
        const {formatted, cursorOffset} = formatWithCursor(currentCode, startPos, "css");
        if (formatted !== currentCode) {
            editor.value = formatted;
            editor.selectionStart = cursorOffset;
            editor.selectionEnd = cursorOffset;
            changed();
            commitDraftHistory();
            setStatus(t("snippetFormatted"), "ready");
        } else {
            setStatus(t("snippetAlreadyFormatted"), "ready");
        }
    }
    const formatButton = action("snippetFormat", () => formatCurrentDraft(), "is-quiet");
    // T-6959：编辑区查找条开关（按需展开）
    const findToggleButton = action("snippetFindBar", () => toggleFindBar());
    const chooseButton = action("snippetChoose", () => openPicker());
    const importButton = action("snippetImport", () => fileInput.click());
    const newButton = action("snippetNew", () => { guardLeave(() => choose({name: "", type: "css", content: ""}, null)); });
    // T-7840: 克隆当前片段为独立可编辑副本 (CAND-07)
    const duplicateButton = action("snippetDuplicate", () => {
        if (!draft.content && !draft.name) return;
        const copyName = nextConflictCopyName(draft.name || t("snippetNew"), snippets.map((s) => s.name));
        guardLeave(() => choose({name: copyName, type: draft.type, content: draft.content}, null));
    }, "is-quiet");
    // T-7064：复制草稿全文——Clipboard API 优先，无权限/非安全上下文回退 execCommand
    function copyText(text) {
        if (!text) { setStatus(t("snippetCopyEmpty"), "warn"); return; }
        const fallbackCopy = () => {
            const scratch = document.createElement("textarea");
            scratch.value = text;
            scratch.setAttribute("readonly", "");
            scratch.style.position = "fixed";
            scratch.style.opacity = "0";
            document.body.appendChild(scratch);
            scratch.select();
            const ok = document.execCommand && document.execCommand("copy");
            scratch.remove();
            if (!ok) throw new Error("execCommand unavailable");
        };
        const job = (navigator.clipboard && navigator.clipboard.writeText)
            ? navigator.clipboard.writeText(text)
            : Promise.resolve().then(fallbackCopy);
        job.then(() => setStatus(t("snippetCopied"), "ready")).catch(() => setStatus(t("snippetCopyFailed"), "warn"));
    }
    function extractSnippetColors(code, limit = 6) {
        if (typeof code !== "string" || !code) return [];
        const re = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|rgba?\([^)]+\)|hsla?\([^)]+\)/g;
        const matches = code.match(re) || [];
        const seen = new Set();
        const results = [];
        for (const m of matches) {
            const cleaned = m.trim();
            if (!seen.has(cleaned)) {
                seen.add(cleaned);
                results.push(cleaned);
                if (results.length >= limit) break;
            }
        }
        return results;
    }
    const colorSwatches = node("span", "sw-studio__color-swatches");
    const copyButton = action("snippetCopy", () => copyText(draft.content || ""));
    const snippetStoreButton = action("snippetStore", () => openPicker(true));
    snippetStoreButton.classList.add("sw-studio__button--store");
    editorBar.append(editorLead, colorSwatches, draftUndoButton, draftRedoButton, formatButton, findToggleButton, chooseButton, snippetStoreButton, importButton, newButton, duplicateButton, copyButton, expandEditorButton);
    const editor = node("textarea", "sw-studio__editor");
    editor.setAttribute("aria-label", t("snippetCode"));
    // 冲突对话框销毁后宿主 Dialog 可能把焦点放回 body；关闭冲突层的
    // 所有出口都回到仍可编辑的草稿区，避免键盘用户失去上下文。
    const focusEditor = () => {
        if (disposed || !editor.isConnected) return;
        try { editor.focus({preventScroll: true}); } catch (_) { editor.focus(); }
    };
    const editorFrame = node("div", "sw-studio__editor-frame");
    editorFrame.setAttribute("tabindex", "-1");
    const lineNumbers = node("div", "sw-studio__line-numbers");
    editorFrame.append(lineNumbers, editor);
    const fileInput = node("input");
    fileInput.type = "file";
    fileInput.accept = ".css,.js,.json,application/json";
    fileInput.hidden = true;
    const restoreInput = node("input");
    restoreInput.type = "file";
    restoreInput.accept = ".json,application/json";
    restoreInput.hidden = true;
    // T-6959：查找条（隐藏起步）——查找 + 替换为 + 计数 + 上/下一处 + 替换全部（两步确认）
    findBar = node("div", "sw-studio__find");
    findBar.hidden = true;
    findQueryInput = node("input", "sw-studio__find-query b3-text-field");
    findQueryInput.placeholder = t("snippetFindQuery");
    findQueryInput.setAttribute("aria-label", t("snippetFindQuery"));
    findReplaceInput = node("input", "sw-studio__find-replace b3-text-field");
    findReplaceInput.placeholder = t("snippetFindReplaceTo");
    findReplaceInput.setAttribute("aria-label", t("snippetFindReplaceTo"));
    findCountLabel = node("span", "sw-studio__find-count");
    findCountLabel.setAttribute("aria-live", "polite");
    const findPrevButton = node("button", "b3-button b3-button--text", "‹");
    findPrevButton.setAttribute("aria-label", t("snippetFindPrev"));
    findPrevButton.addEventListener("click", () => moveFindCursor(-1));
    const findNextButton = node("button", "b3-button b3-button--text", "›");
    findNextButton.setAttribute("aria-label", t("snippetFindNext"));
    findNextButton.addEventListener("click", () => moveFindCursor(1));
    const replaceAllButton = node("button", "b3-button b3-button--text", t("snippetFindReplaceAll"));
    replaceAllButton.addEventListener("click", () => applyReplaceAll(replaceAllButton));
    const findCloseButton = node("button", "b3-button b3-button--text", "✕");
    findCloseButton.setAttribute("aria-label", t("cancel"));
    findCloseButton.addEventListener("click", () => {
        findBar.hidden = true;
        findToggleButton.setAttribute("aria-expanded", "false");
        findMatches = [];
        findCursor = -1;
        replaceArmed = false;
        replaceAllButton.textContent = t("snippetFindReplaceAll");
        findCountLabel.textContent = "";
        try { editor.focus({preventScroll: true}); } catch (_) { editor.focus(); }
    });
    // 查找输入保持焦点与未提交文本；compositionend 和尾随同值 input 只结算一次。
    function bindFindInput(field, onCommit) {
        let committedValue = null;
        field.addEventListener("compositionstart", () => {
            composingFindInputs.add(field);
            committedValue = null;
        });
        field.addEventListener("compositionend", () => {
            composingFindInputs.delete(field);
            committedValue = field.value;
            onCommit();
        });
        field.addEventListener("input", (event) => {
            if (composingFindInputs.has(field) || event.isComposing) return;
            const alreadyCommitted = committedValue !== null && committedValue === field.value;
            committedValue = null;
            if (!alreadyCommitted) onCommit();
        });
        field.addEventListener("keydown", (event) => {
            if (composingFindInputs.has(field) || event.isComposing || event.keyCode === 229) event.stopPropagation();
        });
    }
    bindFindInput(findQueryInput, () => {
        replaceArmed = false;
        replaceAllButton.textContent = t("snippetFindReplaceAll");
        refreshFindMatches();
    });
    bindFindInput(findReplaceInput, () => {
        replaceArmed = false;
        replaceAllButton.textContent = t("snippetFindReplaceAll");
    });
    findQueryInput.addEventListener("keydown", (event) => {
        if (composingFindInputs.has(findQueryInput) || event.isComposing || event.keyCode === 229) return;
        if (event.key === "Enter") {
            event.preventDefault();
            moveFindCursor(event.shiftKey ? -1 : 1);
        } else if (event.key === "Escape") {
            event.preventDefault();
            findCloseButton.click();
        }
    });
    findBar.append(findQueryInput, findCountLabel, findPrevButton, findNextButton, findReplaceInput, replaceAllButton, findCloseButton);
    editorSection.append(editorBar, findBar, editor, fileInput, restoreInput);
    editorFrame.append(editor);
    editorSection.insertBefore(editorFrame, fileInput);
    lower.append(details, editorSection);
    main.append(previewSection, lower);
    const aside = node("aside", "sw-studio__ai");
    aside.setAttribute("aria-label", t("snippetAI"));
    const aiHeader = node("div", "sw-studio__ai-header");
    const aiNav = node("div", "sw-studio__ai-nav");
    aiNav.setAttribute("role", "tablist");
    const aiTabBtn = node("button", "sw-studio__tab-pill is-active", t("snippetAI"));
    aiTabBtn.type = "button";
    aiTabBtn.setAttribute("role", "tab");
    aiTabBtn.setAttribute("aria-selected", "true");
    stackTabBtn = node("button", "sw-studio__tab-pill", locale.i18n.snippetStackTitle || "连续切片暂存栈");
    stackTabBtn.type = "button";
    stackTabBtn.setAttribute("role", "tab");
    stackTabBtn.setAttribute("aria-selected", "false");
    stackTabBtn.style.display = platform?.context?.objectKind === "stack" ? "" : "none";
    aiNav.append(aiTabBtn, stackTabBtn);
    const aiProvider = node("span", "sw-studio__state-badge", t("snippetAIIdle"));
    const aiToggleBtn = node("button", "b3-button b3-button--text sw-studio__ai-collapse-toggle", "›");
    aiToggleBtn.type = "button";
    aiToggleBtn.title = "折叠/展开右侧伴侣栏以扩大预览面积";
    aiToggleBtn.addEventListener("click", () => {
        const collapsed = layout.dataset.aiCollapsed === "true";
        layout.dataset.aiCollapsed = String(!collapsed);
        aiToggleBtn.textContent = !collapsed ? "‹" : "›";
    });
    aiHeader.append(aiNav, aiProvider, aiToggleBtn);
    const stackContainer = node("div", "sw-studio__stack-container");
    stackContainer.hidden = true;

    const setAiElementsVisible = (visible) => {
        [aiNote, aiProviderInfo, modeField, modeHint, contextOptions, contextSummary, aiContextGuide, prompt, aiConsent, aiActions, aiStatus].forEach((el) => {
            el.hidden = !visible;
        });
        if (!visible) {
            aiResultPanel.hidden = true;
            candidateStale.hidden = true;
            candidateActions.hidden = true;
            acceptButton.hidden = true;
        } else {
            updateAIActions();
        }
    };

    aiTabBtn.addEventListener("click", () => {
        aiTabBtn.classList.add("is-active");
        aiTabBtn.setAttribute("aria-selected", "true");
        stackTabBtn.classList.remove("is-active");
        stackTabBtn.setAttribute("aria-selected", "false");
        aside.setAttribute("aria-label", t("snippetAI"));
        setAiElementsVisible(true);
        stackContainer.hidden = true;
    });

    stackTabBtn.addEventListener("click", () => {
        if (layout.dataset.aiCollapsed === "true") {
            layout.dataset.aiCollapsed = "false";
            aiToggleBtn.textContent = "›";
        }
        stackTabBtn.classList.add("is-active");
        stackTabBtn.setAttribute("aria-selected", "true");
        aiTabBtn.classList.remove("is-active");
        aiTabBtn.setAttribute("aria-selected", "false");
        aside.setAttribute("aria-label", locale.i18n.snippetStackTitle || "连续切片暂存栈");
        setAiElementsVisible(false);
        stackContainer.hidden = false;
        initStackView();
        stackHandle?.refresh?.();
    });

    const initStackView = () => {
        if (stackHandle) return;
        stackHandle = mountSnippetStackView(stackContainer, {
            surface: "studio",
            labels: {
                title: locale.i18n.snippetStackTitle,
                captureSelection: locale.i18n.snippetStackCaptureSelection,
                foldImportToggle: locale.i18n.snippetStackFoldToggle,
                clearUnpinned: locale.i18n.snippetStackClearUnpinned,
                undoAction: locale.i18n.snippetStackUndo,
                undoRestoredReceipt: locale.i18n.snippetStackUndoRestored,
                pinnedSuffix: locale.i18n.snippetStackPinnedSuffix,
                tabRaw: locale.i18n.snippetStackTabRaw,
                tabKey: locale.i18n.snippetStackTabKey,
                tabAction: locale.i18n.snippetStackTabAction,
                emptyHint: locale.i18n.snippetStackEmptyHint,
                assembleJournal: locale.i18n.snippetStackAssembleJournal,
                assembleCurrent: locale.i18n.snippetStackAssembleCurrent,
                assembleNewDoc: locale.i18n.snippetStackAssembleNewDoc,
                assembleCopy: locale.i18n.snippetStackAssembleCopy,
                operationFailed: locale.i18n.snippetStackAssembleFailed,
            },
            load: () => (stack?.load ? stack.load() : session.stack),
            save: (next) => {
                if (stack?.save) stack.save(next);
                session.stack = next;
            },
            onCaptureSelection: async () => {
                if (typeof stack?.captureSelection === "function") {
                    const hostRes = await Promise.resolve(stack.captureSelection());
                    if (hostRes && hostRes.added) return hostRes;
                }
                if (!draft.content) return null;
                const current = stack?.load ? stack.load() : session.stack;
                const res = pushSnippetStackItem(current, {
                    rawFragment: draft.content,
                    title: draft.name || locale.i18n.snippetStudioTitle || "代码片段",
                });
                if (res.added && stack?.save) stack.save(res.stack);
                return res;
            },
            onAssemble: typeof stack?.assemble === "function"
                ? (target, _assembled, _state, assembleOpts) => stack.assemble(target, assembleOpts)
                : undefined,
            onOpenBlock: typeof stack?.openBlock === "function"
                ? (blockId, item) => stack.openBlock(blockId, item)
                : undefined,
            onFetchGleanFoldTree: typeof stack?.fetchGleanFoldTree === "function"
                ? () => stack.fetchGleanFoldTree()
                : undefined,
            onAiRefine: typeof stack?.onAiRefine === "function"
                ? (item, ctx) => stack.onAiRefine(item, ctx)
                : undefined,
            onAiSynthesize: typeof stack?.onAiSynthesize === "function"
                ? (items, ctx) => stack.onAiSynthesize(items, ctx)
                : undefined,
        });
    };
    const aiNote = node("p", "sw-studio__hint", t("snippetAIHint"));
    const aiProviderInfo = node("p", "sw-studio__hint", t("snippetAIProviderInfo"));
    const contextOptions = node("div", "sw-studio__ai-context-options");
    const contextInputs = {};
    for (const [key, label] of [["code", "snippetAIIncludeCode"], ["history", "snippetAIIncludeHistory"]]) {
        const field = node("label", "sw-studio__consent", t(label));
        const input = node("input");
        input.type = "checkbox";
        input.setAttribute("aria-label", t(label));
        field.prepend(input);
        contextOptions.appendChild(field);
        contextInputs[key] = input;
    }
    const contextSummary = node("p", "sw-studio__hint sw-studio__ai-context");
    const aiContextGuide = node("div", "sw-studio__ai-context-guide");
    const aiContextGuideText = node("span", "sw-studio__ai-context-guide-text");
    const aiContextGuideBtn = node("button", "sw-studio__button is-quiet sw-studio__ai-context-guide-btn", t("snippetAIEnableCodeBtn"));
    aiContextGuideBtn.type = "button";
    aiContextGuideBtn.addEventListener("click", () => {
        contextInputs.code.checked = true;
        contextInputs.code.dispatchEvent(new (win.Event || Event)("change", {bubbles: true}));
    });
    aiContextGuide.append(aiContextGuideText, aiContextGuideBtn);
    aiContextGuide.hidden = true;
    const modeSelect = select("snippetAIMode", [["generate", "snippetAIGenerate"], ["optimize", "snippetAIOptimize"], ["explain", "snippetAIExplain"], ["iterate", "snippetAIIterate"]]);
    const modeField = node("label", "sw-studio__ai-field", t("snippetAIMode"));
    modeField.appendChild(modeSelect);
    const modeHint = node("p", "sw-studio__hint sw-studio__ai-mode-hint", t("snippetAIGenerateHint"));
    const prompt = node("textarea", "sw-studio__prompt");
    prompt.maxLength = 4000;
    prompt.placeholder = t("snippetAIPrompt");
    prompt.setAttribute("aria-label", t("snippetAIPrompt"));
    const aiConsent = node("label", "sw-studio__consent");
    const aiConsentInput = node("input");
    aiConsentInput.type = "checkbox";
    aiConsent.append(aiConsentInput, doc.createTextNode(t("snippetAIConsent")));
    const aiActions = node("div", "sw-studio__ai-actions");
    let aiThinkingController = null;
    let activeAiThinkingHandle = null;
    const aiThinkingHost = node("div", "sw-studio__ai-thinking");
    aiThinkingHost.hidden = true;
    const cleanupAIThinking = (restoreEmpty = false) => {
        if (aiThinkingController) {
            try { aiThinkingController.abort(); } catch (_) {}
            aiThinkingController = null;
        }
        if (activeAiThinkingHandle) {
            try { activeAiThinkingHandle.done(); } catch (_) {}
            activeAiThinkingHandle = null;
        }
        aiThinkingHost.hidden = true;
        if (restoreEmpty && !aiResult.value && !candidate) {
            aiResult.hidden = true;
            aiEmpty.hidden = false;
        }
    };
    const aiButton = action("snippetAISend", () => void generate(), "is-primary");
    const cancelAIButton = action("snippetAICancel", () => { aiGeneration += 1; ai.cancel(); cancelAIButton.disabled = true; setAIStatus(t("snippetCancelled"), false, "cancelled"); updateAIActions(); cleanupAIThinking(true); });
    cancelAIButton.disabled = true;
    aiButton.disabled = true;
    aiActions.append(aiButton, cancelAIButton);
    const aiStatus = node("p", "sw-studio__hint", t("snippetAIIdle"));
    aiStatus.setAttribute("role", "status");
    aiStatus.setAttribute("aria-live", "polite");
    aiStatus.setAttribute("aria-atomic", "true");
    const aiResultPanel = node("div", "sw-studio__ai-result-panel");
    const aiResultHeader = node("div", "sw-studio__ai-result-header");
    const aiResultTitle = node("strong", "", t("snippetAICandidate"));
    const aiResultMeta = node("span", "sw-studio__editor-meta");
    aiResultHeader.append(aiResultTitle, aiResultMeta);
    aiResultHeader.hidden = true;
    const aiEmpty = node("div", "sw-studio__ai-empty", t("snippetAIResultHint"));
    const aiResult = node("textarea", "sw-studio__ai-result");
    aiResult.readOnly = true;
    aiResult.setAttribute("aria-label", t("snippetAICandidate"));
    aiResult.hidden = true;
    // T-6915（ADR 0083 D1）：代码候选以"本地摘要 + 行级 diff"呈现；explain 保持纯文本。
    const aiDiffSummary = node("p", "sw-studio__hint sw-studio__diff-summary");
    aiDiffSummary.hidden = true;
    const aiDiffScroll = node("div", "sw-studio__diff-scroll");
    const aiDiffNote = node("p", "sw-studio__hint sw-studio__diff-note");
    aiDiffNote.hidden = true;
    const aiDiffPanel = node("div", "sw-studio__diff");
    aiDiffPanel.tabIndex = 0;
    aiDiffPanel.append(aiDiffScroll, aiDiffNote);
    aiDiffPanel.hidden = true;
    aiDiffPanel.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            hideAIDiffPanel();
            if (editor?.isConnected) editor.focus();
            return;
        }
        const hunkButtons = Array.from(aiDiffScroll.querySelectorAll(".sw-studio__diff-hunk-head"));
        if (hunkButtons.length === 0) return;
        const currentIdx = hunkButtons.indexOf(document.activeElement);
        if (event.key === "Home") {
            event.preventDefault();
            event.stopPropagation();
            hunkButtons[0]?.focus({preventScroll: true});
            return;
        }
        if (event.key === "End") {
            event.preventDefault();
            event.stopPropagation();
            hunkButtons[hunkButtons.length - 1]?.focus({preventScroll: true});
            return;
        }
        if (event.key === "ArrowDown" || event.key === "j" || event.key === "J") {
            event.preventDefault();
            event.stopPropagation();
            const nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % hunkButtons.length;
            hunkButtons[nextIdx]?.focus({preventScroll: true});
            return;
        }
        if (event.key === "ArrowUp" || event.key === "k" || event.key === "K") {
            event.preventDefault();
            event.stopPropagation();
            const prevIdx = currentIdx < 0 ? hunkButtons.length - 1 : (currentIdx - 1 + hunkButtons.length) % hunkButtons.length;
            hunkButtons[prevIdx]?.focus({preventScroll: true});
            return;
        }
    });
    aiResultPanel.append(aiResultHeader, aiThinkingHost, aiDiffSummary, aiEmpty, aiResult, aiDiffPanel);
    const applyAcceptedCandidate = () => {
        if (!candidate || candidate.mode === "explain" || busy || disposed) return;
        let applied = candidate.content;
        if (activeDiff && !activeDiff.degraded) {
            const anyAccepted = activeHunkAccepted.some(Boolean);
            if (!anyAccepted) {
                // 全部 ✗ = 放弃候选（ADR 0083 §6）；草稿保持不变。
                candidate = null;
                activeDiff = null;
                acceptButton.disabled = true;
                aiResultHeader.hidden = true;
                aiResult.hidden = true;
                aiEmpty.hidden = false;
                hideAIDiffPanel();
                setAIStatus(t("snippetAIDiscarded"));
                return;
            }
            if (!activeHunkAccepted.every(Boolean)) {
                // 部分应用经行级合并（片段内容统一为 \n 行尾）。
                applied = applyDiffHunks(activeDiff, activeHunkAccepted);
            }
        }
        draft.content = applied;
        draft.type = candidate.type;
        revision += 1;
        candidate = null;
        activeDiff = null;
        acceptButton.disabled = true;
        hideAIDiffPanel();
        aiResultHeader.hidden = true;
        aiResult.hidden = true;
        aiEmpty.hidden = false;
        syncFields();
        // T-6957：AI 接受（整段/逐 hunk 合并）作为一个明确事务落账
        commitDraftHistory();
        renderPreview();
        setStatus(t("snippetAIAccepted"), "ready");
    };
    const acceptButton = action("snippetAIAccept", () => {
        if (!candidate || candidate.mode === "explain" || busy) return;
        if (candidate.revision !== revision) {
            void confirmStudioDialog(t("snippetAIAccept"), t("snippetAIStale")).then((ok) => {
                if (ok) applyAcceptedCandidate();
            });
            return;
        }
        applyAcceptedCandidate();
    }, "is-primary");
    acceptButton.disabled = true;
    const candidateActions = node("div", "sw-studio__ai-actions");
    const candidateCopy = action("snippetAICopyCandidate", () => { if (candidate) copyText(candidate.content); });
    const candidateExport = action("snippetAIExportCandidate", () => {
        if (!candidate) return;
        download(`candidate.${candidate.mode === "explain" ? "txt" : candidate.type}`, candidate.content, "text/plain");
        setAIStatus(t("snippetAIExportCandidate"), true);
    });
    const candidateStale = node("p", "sw-studio__hint sw-studio__ai-stale", t("snippetAICandidateStale"));
    candidateActions.append(candidateCopy, candidateExport);
    const modeHints = {
        generate: "snippetAIGenerateHint",
        optimize: "snippetAIOptimizeHint",
        explain: "snippetAIExplainHint",
        iterate: "snippetAIIterateHint",
    };
    // 渲染行数上限：diff 模型已在 1200 行/侧降级，此处再防极端 hunk 铺满面板。
    const DIFF_RENDER_ROW_MAX = 1500;
    const hideAIDiffPanel = () => {
        aiDiffPanel.hidden = true;
        aiDiffSummary.hidden = true;
        aiDiffNote.hidden = true;
        aiDiffScroll.replaceChildren();
    };
    function renderAIDiff(baselineText, relativeToRound = false) {
        if (!candidate || candidate.mode === "explain") {
            hideAIDiffPanel();
            return;
        }
        const diff = buildSnippetDiff(baselineText, candidate.content);
        const lint = lintSnippet(candidate.type, candidate.content);
        activeDiff = diff;
        activeHunkAccepted = diff.hunks.map(() => true);
        const summary = summarizeDiff(baselineText, candidate.content, diff);
        let summaryText = relativeToRound ? `${t("snippetDiffRoundBase")} · ` : "";
        summaryText += t("snippetDiffSummary")
            .replace("{hunks}", String(summary.hunks))
            .replace("{added}", String(summary.added))
            .replace("{removed}", String(summary.removed));
        if (lint.findings.length) summaryText += " · " + t("snippetDiffFindings").replace("{n}", String(lint.findings.length));
        aiDiffSummary.hidden = false;
        aiDiffSummary.textContent = summaryText;
        const findingLines = new Map();
        for (const finding of lint.findings) {
            const list = findingLines.get(finding.line) || [];
            list.push(finding);
            findingLines.set(finding.line, list);
        }
        aiDiffScroll.replaceChildren();
        let shown = 0;
        if (diff.degraded) {
            aiDiffNote.hidden = false;
            aiDiffNote.textContent = t("snippetDiffDegraded");
        } else {
            for (const [h, hunk] of diff.hunks.entries()) {
                const block = node("div", "sw-studio__diff-hunk");
                const head = node("button", "sw-studio__diff-hunk-head", activeHunkAccepted[h] ? "\u2713" : "\u2717");
                head.type = "button";
                head.title = `${t("snippetDiffHunkToggle")} · ${h + 1}`;
                head.setAttribute("aria-label", head.title);
                head.setAttribute("aria-pressed", "true");
                head.addEventListener("click", () => {
                    activeHunkAccepted[h] = !activeHunkAccepted[h];
                    head.textContent = activeHunkAccepted[h] ? "\u2713" : "\u2717";
                    head.setAttribute("aria-pressed", String(activeHunkAccepted[h]));
                    block.classList.toggle("is-rejected", !activeHunkAccepted[h]);
                });
                const bodyRows = node("div", "sw-studio__diff-hunk-body");
                for (const row of hunk.rows) {
                    if (shown >= DIFF_RENDER_ROW_MAX) break;
                    const line = node("div", `sw-studio__diff-row is-${row.type}`);
                    const aCell = node("span", "sw-studio__diff-ln", row.aLine ? String(row.aLine) : "");
                    const bCell = node("span", "sw-studio__diff-ln", row.bLine ? String(row.bLine) : "");
                    const text = node("span", "sw-studio__diff-text", row.text.length ? row.text : "\u00a0");
                    if (row.bLine && findingLines.has(row.bLine)) {
                        const rowFindings = findingLines.get(row.bLine);
                        line.classList.add("has-finding", rowFindings.some((f) => f.severity === "warn") ? "finding-warn" : "finding-info");
                        line.title = rowFindings.map((f) => f.rule).join(", ");
                    }
                    line.append(aCell, bCell, text);
                    bodyRows.appendChild(line);
                    shown++;
                }
                block.append(head, bodyRows);
                aiDiffScroll.appendChild(block);
                if (shown >= DIFF_RENDER_ROW_MAX) break;
            }
            const hiddenRows = diff.rows.length - shown;
            aiDiffNote.hidden = hiddenRows <= 0;
            if (hiddenRows > 0) aiDiffNote.textContent = t("snippetDiffMore").replace("{n}", String(hiddenRows));
        }
        // 流式原文让位给结构化 diff；接受按钮语义=应用所选 hunk（默认全选）。
        aiResult.hidden = true;
        aiDiffPanel.hidden = false;
    }
    const setAIStatus = (value, ready = false, state = "") => {
        aiStatus.textContent = value;
        aiStatus.dataset.state = state || (ready ? "ready" : "idle");
        aiProvider.textContent = value;
        const stateClass = state === "error" ? " is-error" : state === "loading" ? " is-loading" : ready ? " is-ready" : "";
        aiProvider.className = `sw-studio__state-badge${stateClass}`;
    };
    const updateAIActions = () => {
        const requiresCode = modeSelect.value !== "generate";
        contextInputs.history.disabled = modeSelect.value !== "iterate";
        const contextCode = modeSelect.value === "iterate" && candidate?.type === draft.type && candidate?.mode !== "explain" ? candidate.content : draft.content;
        const selectedCode = contextInputs.code.checked ? contextCode : "";
        const historyCount = modeSelect.value === "iterate" && contextInputs.history.checked ? aiHistory.slice(-6).length : 0;
        contextSummary.textContent = t("snippetAIContextSummary").replace("{bytes}", formatBytes(byteLength(selectedCode))).replace("{messages}", String(historyCount));
        const missingCheckedCode = requiresCode && !contextInputs.code.checked;
        const missingDraftCode = requiresCode && contextInputs.code.checked && !contextCode.trim();
        const codeFieldLabel = contextInputs.code.closest(".sw-studio__consent");
        codeFieldLabel?.classList.toggle("is-attention", missingCheckedCode);
        if (!aside.contains(stackContainer) || stackContainer.hidden) {
            if (missingCheckedCode) {
                aiContextGuideText.textContent = t("snippetAIGuideSelectCode");
                aiContextGuideBtn.hidden = false;
                aiContextGuide.hidden = false;
            } else if (missingDraftCode) {
                aiContextGuideText.textContent = t("snippetAIGuideEmptyCode");
                aiContextGuideBtn.hidden = true;
                aiContextGuide.hidden = false;
            } else {
                aiContextGuide.hidden = true;
            }
        }
        if (cancelAIButton.disabled) {
            aiButton.disabled = busy || !aiConsentInput.checked || !prompt.value.trim()
                || (requiresCode && !selectedCode.trim());
            aiButton.title = missingCheckedCode
                ? t("snippetAIGuideSelectCode")
                : missingDraftCode
                    ? t("snippetAIGuideEmptyCode")
                    : !aiConsentInput.checked || !prompt.value.trim()
                        ? t("snippetAIConsentRequired")
                        : t("snippetAISend");
        }
        candidateCopy.disabled = candidateExport.disabled = !candidate;
        candidateStale.hidden = !candidate || candidate.revision === revision;
    };
    const updateAIMode = () => {
        modeHint.textContent = t(modeHints[modeSelect.value] || modeHints.generate);
        const explanation = modeSelect.value === "explain";
        acceptButton.hidden = explanation;
        if (explanation) acceptButton.disabled = true;
        else if (candidate?.mode !== "explain") acceptButton.disabled = !candidate;
    };
    modeSelect.addEventListener("change", () => {
        updateAIMode();
        updateAIActions();
    });
    Object.values(contextInputs).forEach((input) => input.addEventListener("change", updateAIActions));
    aiConsentInput.addEventListener("change", updateAIActions);
    prompt.addEventListener("input", updateAIActions);
    aside.append(aiHeader, stackContainer, aiNote, aiProviderInfo, modeField, modeHint, contextOptions, contextSummary, aiContextGuide, prompt, aiConsent, aiActions, aiStatus, aiResultPanel, candidateStale, candidateActions, acceptButton);
    const status = node("footer", "sw-studio__status", t("snippetLoading"));
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.setAttribute("aria-atomic", "true");
    status.dataset.state = "loading";
    const setStatus = (message, state = "ready") => {
        status.textContent = message;
        status.dataset.state = state;
    };
    const refresh = action("snippetRefresh", () => { guardLeave(() => void load(true)); });
    const footer = node("div", "sw-studio__footer");
    footer.append(status, saveButton, refresh);
    layout.append(library, main, aside);
    root.replaceChildren(header, layout, footer);
    const preview = createSnippetPreview(previewContainer, {
        title: t("snippetPreview"),
        labels: previewLabels(t),
        onReady: () => {
            if (disposed) return;
            previewShell.dataset.state = "ready";
            previewLoading.hidden = true;
            previewState.textContent = t("snippetPreviewReady");
            previewState.className = "sw-studio__state-badge is-ready";
        },
        onError: (message) => {
            if (!disposed) {
                setStatus(`${t("snippetPreviewError")} ${message}`, "error");
                previewState.textContent = t("snippetPreviewError");
                previewState.className = "sw-studio__state-badge is-error";
            }
        },
    });
    // T-7022：左栏独立隔离实例——渲染「已保存版本」的保存代码（baseline.type +
    // original），与草稿栏互不共享 iframe；环境（场景/宽度/主题）随每次渲染同步。
    const previewSaved = createSnippetPreview(savedCanvas, {
        title: t("snippetPaneSaved"),
        labels: previewLabels(t),
    });
    // 左栏内容签名：保存代码/身份或观察环境变化才重建 iframe，输入草稿时不闪动。
    let savedRenderKey = "";
    // T-7022 按钮盘点（随双栏落账）：previewLead=标题；compareButton=单栏模式
    // 「已保存/草稿」切换（双栏隐藏）；themeButton/sceneSelect/widthSelect=观察
    // 环境（两栏同步）；stopButton=重置预览；snippetRunJS 已随安全半场移除。
    const SNIPPET_DUAL_PANE_MIN = 860;
    const dualPaneObserver = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
        if (disposed) return;
        const dual = previewShell.clientWidth >= SNIPPET_DUAL_PANE_MIN;
        if ((previewDual.dataset.view === "dual") !== dual) renderPreview();
    }) : null;
    dualPaneObserver?.observe(previewShell);
    const errorText = (error) => {
        const code = String(error?.message || error?.code || "");
        if (code === "snippet-import-invalid") return t("snippetImportInvalid");
        if (code.startsWith("gist-")) {
            if (code === "gist-write-unknown") return t("snippetGistPending");
            if (code === "gist-request-rejected") return t("snippetGistFailed");
            if (code === "gist-token-required" || code === "gist-token-invalid") return t("snippetGistTokenRequired");
            if (code === "gist-conflict") return t("snippetGistStale");
            if (code === "gist-access-denied") return t("snippetGistRateLimit") || t("snippetGistFailed");
            return t("snippetGistFailed");
        }
        if (/restore-unverified/i.test(code)) return t("snippetRestorePending");
        if (code === "ai_unavailable") return t("snippetAIUnavailable") || "思源 AI 未配置，请前往思源设置 → AI 配置。";
        if (code === "ai_endpoint_unsupported") return t("snippetAIEndpointUnsupported") || t("snippetAIUnavailable");
        if (code === "permission_denied") return t("snippetAIPermissionDenied");
        if (code === "context_too_large") return t("snippetAIContextTooLarge");
        if (/backup|restore/i.test(code)) return t("snippetRestoreInvalid");
        if (/conflict|changed|missing|duplicate/i.test(code)) return t("snippetConflict");
        if (/unsupported|unavailable|404/i.test(code)) return t("snippetUnavailable");
        if (/cancel|abort|disposed/i.test(code)) return t("snippetCancelled");
        if (/timeout/i.test(code)) return t("snippetTimeout");
        if (/size|large|limit/i.test(code)) return t("snippetTooLarge");
        if (/invalid|malformed|truncat/i.test(code)) return t("snippetInvalid");
        return t("snippetFailed");
    };
    const gistFetch = typeof win.fetch === "function" ? win.fetch.bind(win) : globalThis.fetch;
    function readGistSettings() {
        try { return gist?.load ? normalizeGistSettings(gist.load()) : gistSettings; }
        catch (_) { return gistSettings; }
    }
    function persistGistSettings(next) {
        try {
            const prevSettings = gistSettings;
            const result = gist?.save?.(next);
            gistSettings = next;
            if (result && typeof result.then === "function") {
                void result.then((ok) => {
                    if (ok === false && !disposed) {
                        gistSettings = prevSettings;
                        gistEditingToken = !gistSettings.token;
                        syncGistFields();
                        setStatus(t("snippetFailed"), "error");
                    }
                }).catch(() => {
                    if (!disposed) {
                        gistSettings = prevSettings;
                        gistEditingToken = !gistSettings.token;
                        syncGistFields();
                        setStatus(t("snippetFailed"), "error");
                    }
                });
            }
            return true;
        } catch (_) {
            setStatus(t("snippetFailed"), "error");
            return false;
        }
    }
    function cancelGistRequest(showStatus = true) {
        const uncertain = gistWriting || Boolean(gistWritePending);
        if (gistWriting && !gistWritePending) rememberUnknownGistWrite(gistWriteMode);
        gistGeneration += 1;
        gistController?.abort();
        gistController = null;
        gistBusy = false;
        gistWriting = false;
        if (!disposed) {
            syncGistFields();
            layout.setAttribute("aria-busy", String(loading || busy));
            if (showStatus) setStatus(t(uncertain ? "snippetGistPending" : "snippetCancelled"), uncertain ? "warn" : "ready");
        }
    }
    function openGistRecoveryDialog() {
        if (!gistWritePending || disposed) return;
        const dialog = new Dialog({
            title: t("snippetGistRecoveryTitle"),
            content: '<div class="sw-studio__gist-recovery"></div>',
            width: "min(460px, 92vw)",
        });
        mountPlatformDialogTitleWrap(dialog.element, t("snippetGistRecoveryTitle") || "Gist 写入状态恢复", "", "iconCloud");
        mountPlatformDialogCloseHint(dialog.element, locale.i18n.platformCloseHint || "to close");
        const box = dialog.element.querySelector(".sw-studio__gist-recovery");
        if (!box) { dialog.destroy(); return; }
        const message = node("p", "sw-studio__hint", t("snippetGistRecoveryMessage"));
        const actions = node("div", "sw-studio__commands");
        const confirm = action("snippetGistRecoveryConfirm", () => {
            clearUnknownGistWrite();
            dialog.destroy();
            syncFields();
            setStatus(t("snippetGistRecoveryUnlocked"), "warn");
        }, "is-primary");
        const keepLocked = action("snippetGistRecoveryCancel", () => dialog.destroy(), "is-quiet");
        actions.append(confirm, keepLocked);
        box.append(message, actions);
        dialog.element.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                dialog.destroy();
                return;
            }
            if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
                const buttons = [confirm, keepLocked].filter((b) => !b.disabled);
                const idx = buttons.indexOf(doc.activeElement);
                if (idx >= 0) {
                    event.preventDefault();
                    const nextIdx = (idx + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
                    buttons[nextIdx]?.focus({preventScroll: true});
                }
            }
        });
        keepLocked.focus({preventScroll: true});
    }
    function syncGistFields() {
        const hasToken = Boolean(gistSettings.token || gistSettings.hasToken);
        const writeLocked = Boolean(gistWritePending);
        const maskedToken = gistSettings.token ? maskGistToken(gistSettings.token) : (hasToken ? "••••" : "");
        gistTokenState.textContent = hasToken ? `${t("snippetGistTokenSet")} · ${maskedToken}` : t("snippetGistTokenPlaceholder");
        gistTokenState.dataset.state = hasToken ? "ready" : "blocked";
        gistTokenLabel.hidden = hasToken && !gistEditingToken;
        gistSaveTokenButton.hidden = hasToken && !gistEditingToken;
        gistReplaceTokenButton.hidden = !hasToken || gistEditingToken;
        gistReplaceTokenButton.disabled = gistBusy;
        gistSaveTokenButton.disabled = gistBusy;
        gistClearTokenButton.disabled = gistBusy || !hasToken;
        gistPublishButton.disabled = writeLocked || gistBusy || busy || loading || loadFailed || dirty() || !baseline || !draft.content.trim();
        gistUpdateButton.disabled = writeLocked || gistPublishButton.disabled || !gistUrlInput.value.trim();
        gistPreviewButton.disabled = gistBusy || loading || loadFailed || !gistUrlInput.value.trim();
        gistTokenInput.disabled = gistBusy;
        gistDescriptionInput.disabled = gistBusy;
        gistUrlInput.disabled = gistBusy;
        gistCancelButton.hidden = !gistBusy;
        gistRecoverButton.hidden = !writeLocked;
        gistPendingNotice.hidden = !writeLocked;
        gistUpdateButton.textContent = t(gistPreview ? "snippetGistPublishUpdate" : "snippetGistPrepareUpdate");
    }
    function renderGistPreview() {
        gistPreviewBox.replaceChildren();
        if (!gistPreview) return;
        if (gistPreview.parseable.length === 0) {
            gistPreviewBox.appendChild(node("p", "sw-studio__hint", t("snippetGistPreviewEmpty")));
        }
        gistPreview.files.forEach((file) => {
            const row = node("div", `sw-studio__gist-row ${file.parseable ? "is-ready" : "is-muted"}`);
            const title = node("strong", "sw-studio__gist-file", file.filename);
            const state = node("span", "sw-studio__tag", file.parseable ? t("snippetGistParseable") : t("snippetGistUnparseable"));
            row.append(title, state);
            if (file.remoteId && file.parseable) {
                const local = snippets.find((entry) => entry.id === file.remoteId);
                if (local) {
                    const diff = buildSnippetDiff(local.content || "", file.content || "");
                    const summary = summarizeDiff(local.content || "", file.content || "", diff);
                    const comparison = node("details", "sw-studio__gist-diff");
                    comparison.appendChild(node("summary", "sw-studio__hint", t("snippetGistDiff").replace("{added}", String(summary.added)).replace("{removed}", String(summary.removed))));
                    diff.rows.slice(0, 200).forEach((line) => comparison.appendChild(node("pre", "sw-studio__gist-diff-line is-" + line.type,
                        (line.type === "ins" ? "+ " : line.type === "del" ? "- " : "  ") + line.text)));
                    if (diff.rows.length > 200 || diff.degraded) comparison.appendChild(node("p", "sw-studio__hint", t("snippetDiffDegraded")));
                    row.appendChild(comparison);
                }
            }
            if (file.parseable) {
                const index = gistPreview.parseable.indexOf(file);
                const capturedPreview = gistPreview;
                const importButton = node("button", "sw-studio__button is-quiet", t("snippetGistImport"));
                importButton.type = "button";
                importButton.addEventListener("click", () => guardLeave(() => {
                    const imported = buildGistImportDraft(capturedPreview, index);
                    choose(imported, null);
                    setStatus(t("snippetGistImported"), "ready");
                }));
                row.appendChild(importButton);
            }
            gistPreviewBox.appendChild(row);
        });
    }
    async function previewGistImport() {
        if (gistBusy || loading || loadFailed || disposed) return;
        const token = readGistSettings().token;
        const generation = ++gistGeneration;
        const startedRevision = revision;
        gistController = new AbortController();
        gistBusy = true;
        gistPreview = null;
        gistPreviewBox.replaceChildren(node("p", "sw-studio__hint", t("snippetGistPreviewLoading")));
        syncFields();
        try {
            const next = await fetchGistPreview(gistUrlInput.value, {token, fetchImpl: gistFetch, signal: gistController.signal});
            if (disposed || generation !== gistGeneration) return;
            if (revision !== startedRevision) { gistPreviewBox.replaceChildren(); setStatus(t("snippetGistStale"), "warn"); return; }
            gistPreview = next;
            gistDescriptionInput.value = next.description;
            renderGistPreview();
            setStatus(t("snippetGistLink"), "ready");
        } catch (error) {
            if (disposed || generation !== gistGeneration) return;
            gistPreview = null;
            renderGistPreview();
            setStatus(errorText(error), "error");
        } finally {
            if (!disposed && generation === gistGeneration) {
                gistBusy = false;
                gistController = null;
                syncFields();
            }
        }
    }
    async function publishCurrentGist(update = false) {
        if (gistWritePending || gistBusy || busy || loading || loadFailed || disposed || !baseline || dirty() || !draft.content.trim()) return;
        const token = readGistSettings().token;
        if (!token) { setStatus(t("snippetGistTokenRequired"), "error"); return; }
        if (update && !gistUrlInput.value.trim()) return;
        if (update && !gistPreview) { await previewGistImport(); return; }
        const captured = {...draft};
        const expected = gistPreview;
        const generation = ++gistGeneration;
        gistController = new AbortController();
        gistBusy = true;
        gistWriting = true;
        gistWriteMode = update ? "update" : "create";
        syncFields();
        try {
            const result = await publishGist({
                token, snippet: captured, gistUrl: update ? gistUrlInput.value : "",
                description: gistDescriptionInput.value || captured.name, fetchImpl: gistFetch,
                expected, signal: gistController.signal,
                onWriteStart: () => {
                    rememberUnknownGistWrite(update ? "update" : "create");
                    syncGistFields();
                },
            });
            if (disposed || generation !== gistGeneration) return;
            clearUnknownGistWrite();
            gistUrlInput.value = result.url;
            gistPreview = null;
            gistPreviewBox.replaceChildren();
            if (!persistGistSettings(rememberGistLink(readGistSettings(), captured.id, result.url))) {
                setStatus(t("snippetGistPending") + " " + result.url, "warn");
                return;
            }
            setStatus(t("snippetGistPublished"), "ready");
        } catch (error) {
            if (disposed || generation !== gistGeneration) return;
            if (error?.message !== "gist-write-unknown") clearUnknownGistWrite();
            gistPreview = null;
            gistPreviewBox.replaceChildren();
            if (error?.message === "gist-write-unknown") {
                setStatus(t("snippetGistPending"), "warn");
            } else {
                const errCard = node("div", "sw-studio__gist-error");
                errCard.setAttribute("role", "alert");
                const errTitle = node("strong", "", errorText(error));
                const errHint = node("p", "sw-studio__hint", error?.message === "gist-access-denied"
                    ? (t("snippetGistRateLimitHint") || "GitHub API 限频或权限不足，请稍后重试或检查 Token 的 gist 权限范围。")
                    : (t("snippetGistRetryHint") || "发布遇到异常，可检查网络或等待片刻后重试。"));
                errCard.append(errTitle, errHint);
                gistPreviewBox.appendChild(errCard);
                setStatus(errorText(error), "error");
            }
        } finally {
            if (!disposed && generation === gistGeneration) {
                gistBusy = false;
                gistWriting = false;
                gistController = null;
                syncFields();
            }
        }
    }
    const byteLength = (content) => new TextEncoder().encode(String(content || "")).byteLength;
    const lineLength = (content) => content ? String(content).split(/\r\n|\r|\n/).length : 0;
    const formatBytes = (bytes) => bytes < 1024 ? `${bytes} ${t("snippetBytes")}` : `${(bytes / 1024).toFixed(1)} KiB`;
    const sourceLabel = () => t(selectedSource === "native" ? "snippetMine" : selectedSource === "builtin" ? "snippetBuiltins" : "snippetDraft");
    const masterKey = (type) => type === "css" ? "enabledCSS" : "enabledJS";
    function syncMasterControls() {
        for (const [type, entry] of Object.entries(masterButtons)) {
            const value = masterFlags[masterKey(type)];
            const stateLabel = value === true ? t("snippetMasterEnabled") : value === false ? t("snippetMasterDisabled") : t("snippetMasterUnavailable");
            entry.button.textContent = `${t(entry.labelKey)} · ${stateLabel}`;
            entry.button.setAttribute("aria-pressed", value === true ? "true" : "false");
            entry.button.classList.toggle("is-active", value === true);
            entry.button.disabled = busy || loading || loadFailed || masterBusy || typeof value !== "boolean";
        }
    }
    async function refreshMasterFlags() {
        if (typeof store.readSettings !== "function") return;
        try {
            const next = await store.readSettings();
            if (disposed || typeof next?.enabledCSS !== "boolean" || typeof next?.enabledJS !== "boolean") return;
            masterFlags = {enabledCSS: next.enabledCSS, enabledJS: next.enabledJS};
            refreshSnapshotSig();
            syncFields();
        } catch (_) { /* an unavailable host setting remains visibly unavailable */ }
    }
    async function toggleMaster(type) {
        if (busy || loading || loadFailed || masterBusy || disposed) return;
        if (typeof store.setMaster !== "function") {
            setStatus(t("snippetMasterUnavailable"), "blocked");
            return;
        }
        const key = masterKey(type);
        const current = masterFlags[key];
        if (typeof current !== "boolean") {
            setStatus(t("snippetMasterUnavailable"), "blocked");
            return;
        }
        masterBusy = true;
        syncFields();
        try {
            const next = await store.setMaster(type, !current);
            if (disposed) return;
            if (typeof next?.enabledCSS !== "boolean" || typeof next?.enabledJS !== "boolean") throw new Error("snippet-config-unavailable");
            masterFlags = {enabledCSS: next.enabledCSS, enabledJS: next.enabledJS};
            setStatus(t("snippetMasterSaved"), "ready");
        } catch (error) {
            showErrorStatus(error);
        } finally {
            masterBusy = false;
            if (!disposed) syncFields();
        }
    }
    function syncFields(preserveMetadataInput = false) {
        nameInput.value = draft.name;
        typeSelect.value = draft.type;
        editor.value = draft.content;
        publishInput.checked = draft.disabledInPublish === true;
        session.draft = {...draft};
        session.baseline = baseline ? {...baseline} : null;
        if (!preserveMetadataInput) syncMetadataFields();
        for (const input of Object.values(metadataInputs)) input.disabled = busy || loading || !groups;
        session.gistSourceUrl = gistSourceUrl;
        const bytes = byteLength(draft.content);
        const lines = lineLength(draft.content);
        const shortName = draft.name.trim() || t("snippetNew");
        const unsaved = dirty();
        const savedState = unsaved ? t("snippetUnsaved") : baseline ? baseline.enabled ? t("snippetEnabled") : t("snippetDisabled") : t("snippetDraft");
        const stateClass = unsaved ? "is-draft" : baseline ? baseline.enabled ? "is-ready" : "is-muted" : "is-draft";
        selectionName.textContent = shortName;
        selectionType.textContent = draft.type.toUpperCase();
        selectionStatus.textContent = savedState;
        selectionStatus.className = `sw-studio__state-badge ${stateClass}`;
        selectionMeta.textContent = `${sourceLabel()} · ${formatBytes(bytes)} · ${lines} ${t("snippetLines")}`;
        const nativePosition = baseline ? snippets.findIndex((item) => item.id === baseline.id) : -1;
        orderMeta.textContent = nativePosition >= 0
            ? `${t("snippetOrderHint")} ${nativePosition + 1}/${snippets.length}`
            : `${t("snippetOrderHint")} · ${t("snippetDraft")}`;
        cascadeHint.textContent = draft.type === "css" ? t("snippetCascadeHint") : t("snippetJSCascadeHint");
        headerContext.textContent = `${shortName} · ${draft.type.toUpperCase()}`;
        headerState.textContent = savedState;
        headerState.className = `sw-studio__state-badge ${stateClass}`;
        editorMeta.textContent = `${formatBytes(bytes)} · ${lines} ${t("snippetLines")}`;
        syncEditorChrome();
        previewType.textContent = draft.type.toUpperCase();
        compareButton.disabled = busy || !baseline;
        compareButton.title = baseline ? t("snippetCompare") : t("snippetCompareUnavailable");
        if (!baseline) {
            showOriginal = false;
            compareButton.setAttribute("aria-pressed", "false");
        }
        typeSelect.disabled = Boolean(baseline) || busy || gistWriting;
        typeNote.hidden = !baseline;
        saveButton.textContent = t(baseline ? "snippetSave" : "snippetSaveDisabled");
        toggleButton.textContent = t(baseline?.enabled ? "snippetDisable" : "snippetEnable");
        state.textContent = t(baseline ? baseline.enabled ? "snippetEnabled" : "snippetDisabled" : "snippetDraft");
        const masterEnabled = masterFlags[masterKey(draft.type)];
        if (masterEnabled === false) state.textContent += ` · ${t("snippetMasterOff")}`;
        saveButton.disabled = busy || gistWriting || loading || loadFailed || !draft.name.trim() || !draft.content.trim();
        toggleButton.disabled = busy || gistWriting || loading || loadFailed || !baseline;
        deleteButton.disabled = busy || gistWriting || loading || loadFailed || !baseline;
        exportButton.disabled = !draft.content;
        submissionButton.disabled = !draft.content;
        chooseButton.disabled = busy || gistWriting;
        importButton.disabled = busy || gistWriting;
        newButton.disabled = busy || gistWriting;
        duplicateButton.disabled = busy || gistWriting || (!draft.content && !draft.name);
        backupButton.disabled = busy || loading || loadFailed;
        restoreButton.disabled = busy || loading || loadFailed;
        restoreUndoButton.hidden = restoreUndoStack.length === 0;
        restoreUndoButton.disabled = busy || loading || loadFailed || restoreUndoStack.length === 0;
        restoreUndoButton.textContent = restoreUndoStack.length > 1
            ? `${t("snippetRestoreUndo")} (${restoreUndoStack.length})`
            : t("snippetRestoreUndo");
        // T-6959：busy 期间查找/替换控件跟随禁用
        if (findQueryInput) findQueryInput.disabled = busy;
        if (findReplaceInput) findReplaceInput.disabled = busy;
        // T-6957：撤销/重做可用态跟随草稿历史
        draftUndoButton.disabled = busy || !canUndoDraftHistory(draftHistory);
        draftRedoButton.disabled = busy || !canRedoDraftHistory(draftHistory);
        refresh.disabled = busy || loading;
        nameInput.disabled = busy || gistWriting;
        editor.disabled = busy || gistWriting;
        publishInput.disabled = busy || gistWriting || loading || loadFailed;
        syncMasterControls();
        syncGistFields();
        syncStyleSettingsPanel();
        layout.setAttribute("aria-busy", String(loading || busy || gistBusy));
        updateAIActions();
        updateAIMode();
        renderLibrary();
    }
    async function toggleNativeSnippet(item, busySet, refresh) {
        if (item?.source === "builtin" || !item?.id || busy || loading || loadFailed || disposed) return;
        if (dirty()) {
            setStatus(t("snippetSaveFirst"), "blocked");
            return;
        }
        if (busySet.has(item.id)) return;
        const latest = snippets.find((entry) => entry.id === item.id);
        if (!latest) {
            setStatus(t("snippetUnavailable"), "blocked");
            return;
        }
        if (latest.type === "js" && !latest.enabled && !await confirmStudioDialog(t("snippetEnable"), t("snippetConfirmJS"))) return;
        if (disposed) return;
        busySet.add(item.id);
        refresh?.();
        try {
            const next = await store.mutate(latest, "toggle", {...latest, enabled: !latest.enabled});
            if (disposed) return;
            if (!Array.isArray(next)) throw new Error("snippet-invalid-response");
            snippets = next;
            refreshSnapshotSig();
            const saved = next.find((entry) => entry.id === latest.id);
            if (!saved) {
                setStatus(t("snippetUnavailable"), "error");
                return;
            }
            if (baseline?.id === latest.id) {
                baseline = {...saved};
                draft = {...draft, enabled: saved.enabled};
                syncFields();
            }
            setStatus(saved.enabled ? t("snippetEnabled") : t("snippetDisabled"), "ready");
        } catch (error) {
            showErrorStatus(error);
        } finally {
            busySet.delete(item.id);
            if (!disposed) refresh?.();
        }
    }
    function renderLibrary() {
        if (!libraryList) return;
        const query = librarySearch.value.trim().toLowerCase();
        let entries = snippets.filter((item) => {
            if (libraryFilter === "enabled" && !item.enabled) return false;
            if (libraryFilter !== "all" && libraryFilter !== "enabled" && libraryFilter !== "recent" && item.type !== libraryFilter) return false;
            return !query || `${item.name} ${item.type}`.toLowerCase().includes(query);
        });
        // T-7846: 片段列表支持按最近修改时间逆序排序与最近过滤 (CAND-13)
        entries.sort((a, b) => {
            const timeA = Number(a.updated || a.created || a.mtime || 0);
            const timeB = Number(b.updated || b.created || b.mtime || 0);
            if (timeA !== timeB) return timeB - timeA;
            return String(a.name || "").localeCompare(String(b.name || ""));
        });
        if (libraryFilter === "recent") {
            entries = entries.slice(0, 10);
        }
        libraryCount.textContent = String(entries.length);
        libraryFilterButtons.forEach((button, value) => button.setAttribute("aria-pressed", String(value === libraryFilter)));

        // T-7699: 顶栏统计胶囊双向联动
        if (metricsBar) {
            metricsBar.replaceChildren();
            const stats = calculateSnippetStats(snippets);
            const pills = buildSnippetMetricPills(stats, {
                all: t("snippetAllTypes") || "全部",
                enabled: t("snippetEnabled") || "已启用",
                css: t("snippetCSS") || "CSS",
                js: t("snippetJS") || "JavaScript",
            });
            for (const pill of pills) {
                const btn = node("button", `sw-studio__metric-pill${pill.isDataAccent ? " is-data-accent" : ""}`);
                btn.type = "button";
                btn.dataset.pillFilter = pill.filterType;
                const isActive = libraryFilter === pill.filterType;
                btn.classList.toggle("is-active", isActive);
                btn.setAttribute("aria-pressed", String(isActive));
                btn.setAttribute("aria-label", `${pill.label}: ${pill.count}`);
                btn.append(
                    node("span", "sw-studio__metric-label", pill.label),
                    node("span", "sw-studio__metric-count", String(pill.count))
                );
                btn.addEventListener("click", () => {
                    if (libraryFilter === pill.filterType) {
                        libraryFilter = "all";
                    } else {
                        libraryFilter = pill.filterType;
                    }
                    renderLibrary();
                });
                metricsBar.appendChild(btn);
            }
        }
        libraryList.replaceChildren();
        const storeCta = node("button", "sw-studio__library-store-cta");
        storeCta.type = "button";
        storeCta.append(
            node("strong", "sw-studio__library-store-cta-title", `🔥 链滴社区名作 & 预设片段商店（${COMMUNITY_SNIPPETS.length + BUILTIN_SNIPPETS.length} 款精选）`),
            node("span", "sw-studio__library-store-cta-desc", "含彩虹大纲树、Mac 终端代码块、柔彩 Callout、莫兰迪标签等，点击预览并一键启用 →"),
        );
        storeCta.addEventListener("click", () => openPicker(true));
        libraryList.appendChild(storeCta);
        if (!entries.length) {
            const emptyBox = node("div", "sw-studio__library-empty-state");
            emptyBox.appendChild(node("p", "sw-studio__library-empty", t("snippetNoResults")));
            const emptyActions = node("div", "sw-studio__library-empty-actions");
            emptyActions.style.display = "flex";
            emptyActions.style.gap = "8px";
            emptyActions.style.justifyContent = "center";
            emptyActions.style.flexWrap = "wrap";
            if (query || libraryFilter !== "all") {
                const resetBtn = node("button", "b3-button b3-button--outline", "重置筛选");
                resetBtn.type = "button";
                resetBtn.addEventListener("click", () => {
                    librarySearch.value = "";
                    libraryFilter = "all";
                    renderLibrary();
                    librarySearch.focus({preventScroll: true});
                });
                emptyActions.appendChild(resetBtn);
            }
            const emptyNewBtn = node("button", "b3-button b3-button--text", t("snippetNew") || "新建片段");
            emptyNewBtn.type = "button";
            emptyNewBtn.addEventListener("click", () => newButton.click());
            emptyActions.appendChild(emptyNewBtn);
            emptyBox.appendChild(emptyActions);
            libraryList.appendChild(emptyBox);
        }
        for (const item of entries) {
            const row = node("div", "sw-studio__library-item-wrap");
            row.classList.toggle("is-active", item.id === baseline?.id);
            row.classList.toggle("is-enabled", item.enabled === true);
            const button = node("button", "sw-studio__library-item");
            button.type = "button";
            button.dataset.librarySnippetId = item.id;
            button.classList.toggle("is-active", item.id === baseline?.id);
            button.setAttribute("aria-pressed", String(item.id === baseline?.id));
            button.disabled = libraryToggleBusy.has(item.id) || busy || loading || loadFailed;
            const stateBadge = node("span", "sw-studio__library-item-state", item.enabled ? t("snippetEnabled") : t("snippetDisabled"));
            stateBadge.classList.toggle("is-enabled", item.enabled === true);
            button.append(node("span", "sw-studio__catalog-kind", item.type.toUpperCase()), node("span", "sw-studio__library-item-copy", item.name), stateBadge);
            button.addEventListener("click", () => guardLeave(() => choose(item, item)));
            const actions = node("div", "sw-studio__library-item-actions");
            const copyBtn = node("button", "sw-studio__library-copy b3-tooltips b3-tooltips__s", "📋");
            copyBtn.type = "button";
            copyBtn.setAttribute("aria-label", `${t("snippetCopy") || "复制"}: ${item.name}`);
            copyBtn.title = t("snippetCopy") || "复制代码";
            copyBtn.addEventListener("click", (event) => {
                event.stopPropagation();
                copyText(item.content);
                setStatus(t("snippetCopied") || "已复制代码片段", "ready");
            });
            const toggle = action(item.enabled ? "snippetDisable" : "snippetEnable", (event) => {
                event.stopPropagation();
                void toggleNativeSnippet(item, libraryToggleBusy, renderLibrary);
            }, "is-quiet");
            toggle.className = "sw-studio__library-toggle";
            toggle.dataset.librarySnippetToggleId = item.id;
            toggle.setAttribute("aria-pressed", String(item.enabled === true));
            toggle.setAttribute("aria-label", `${t(item.enabled ? "snippetDisable" : "snippetEnable")}: ${item.name}`);
            toggle.title = t(item.enabled ? "snippetDisable" : "snippetEnable");
            toggle.disabled = libraryToggleBusy.has(item.id) || busy || loading || loadFailed;
            actions.append(toggle, copyBtn);
            row.append(button, actions);
            libraryList.appendChild(row);
        }
    }
    function syncEditorChrome() {
        const lineState = buildEditorLineNumbers(editor.value);
        lineNumbers.textContent = lineState.text;
        lineNumbers.dataset.lineCount = String(lineState.lineCount);
        const bracketState = analyzeEditorBrackets(editor.value);
        let status = bracketState.truncated
            ? t("snippetTooLarge")
            : bracketState.issues.length > 0
                ? `${t("snippetDiagnosticsError")}: ${bracketState.issues.length}`
                : `${t("snippetDiagnostics")} ✓`;
        editorMeta.textContent = `${formatBytes(byteLength(editor.value))} · ${lineState.lineCount} ${t("snippetLines")} · ${status}`;
        colorSwatches.replaceChildren();
        const colors = extractSnippetColors(editor.value);
        colors.forEach((color) => {
            const swatch = node("span", "sw-studio__color-swatch");
            swatch.style.backgroundColor = color;
            swatch.title = `${t("snippetCopy") || "复制"}: ${color}`;
            swatch.addEventListener("click", () => copyText(color));
            colorSwatches.appendChild(swatch);
        });
    }
    function renderPreview() {
        clearTimeout(previewTimer);
        if (disposed) return;
        // T-7022：草稿栏恒渲染草稿内容；「已保存」由独立左栏承载（单栏窄容器经
        // compareButton 切换视图，不再共用同一 iframe 换内容）。
        const content = draft.type === "css" && currentStyleSchema.vars.length > 0
            ? renderStyleSettingsPreviewCss(draft.content, currentStyleValues, currentStyleSchema)
            : draft.content;
        // 布局判定：宽容器双栏并排；窄容器单栏（showOriginal 仅在单栏模式生效）。
        const dual = previewShell.clientWidth >= SNIPPET_DUAL_PANE_MIN;
        const savedView = !dual && showOriginal && !!baseline;
        previewDual.dataset.view = dual ? "dual" : (savedView ? "saved" : "draft");
        compareButton.hidden = dual;
        if (byteLength(content) > SNIPPET_CODE_MAX) {
            // 拒绝超限草稿时清掉旧 iframe/诊断，避免上一份可渲染内容继续冒充当前草稿。
            // 保存栏仍保留已保存版本；当前草稿栏必须明确进入错误态并等待用户缩减内容。
            preview.clear();
            previewContainer.replaceChildren();
            previewShell.dataset.state = "error";
            previewLoading.hidden = true;
            previewState.textContent = t("snippetTooLarge");
            previewState.className = "sw-studio__state-badge is-error";
            previewReceipt.textContent = t("snippetTooLarge");
            previewReceipt.dataset.theme = "error";
            diagnosticsDetails.hidden = true;
            setStatus(t("snippetTooLarge"), "error");
            return;
        }
        previewShell.dataset.state = "loading";
        previewLoading.hidden = false;
        previewState.textContent = t("snippetPreviewLoading");
        previewState.className = "sw-studio__state-badge is-loading";
        previewHint.textContent = draft.type === "js" ? `${t("snippetPreviewHint")} ${t("snippetJSPreviewUnavailable")}` : t("snippetPreviewHint");
        // T-6987：能力回执——纯模型白名单解析 + 人读格式；探针命中数与预览同源计算。
        const capability = resolvePreviewCapability({
            type: draft.type, scene: previewScene, width: previewWidth,
            dark, baseline: savedView,
            probeHits: draft.type === "css" ? analyzeCssCoverage(content) : [],
            containerWidth: previewContainer.clientWidth,
        });
        previewReceipt.textContent = formatPreviewCapability(capability, {
            scene: sceneSelect.options[sceneSelect.selectedIndex]?.textContent || capability.scene,
            width: widthSelect.options[widthSelect.selectedIndex]?.textContent || capability.viewport.id,
            theme: dark ? t("snippetDarkPreview") : t("snippetCompare"),
        }, {
            probeOn: t("snippetCapabilityProbeOn"),
            probeOff: t("snippetCapabilityProbeOff"),
            scriptCss: t("snippetCapabilityScriptCss"),
            network: t("snippetCapabilityNetwork"),
            tokenProfile: t("snippetCapabilityTokenProfile"),
            tokenBaseline: t("snippetCapabilityTokenBaseline"),
            semantics: t("snippetCapabilitySemantics"),
            singleView: t("snippetCapabilitySingleView"),
            sceneLabel: t("snippetCapabilitySceneLabel"),
            widthLabel: t("snippetCapabilityWidthLabel"),
            themeLabel: t("snippetCapabilityThemeLabel"),
        });
        previewReceipt.dataset.theme = capability.theme;
        // T-6988：覆盖诊断——仅 CSS 预览；JS 片段无样式可诊断，面板隐藏。
        if (draft.type !== "css") {
            diagnosticsDetails.hidden = true;
        } else {
            const diagnostics = analyzeSelectorDiagnostics(content);
            const counts = diagnostics.counts;
            const totalFindings = counts.hit + counts.miss + counts.unknown + diagnostics.errors.length;
            diagnosticsSummary.dataset.findings = String(totalFindings);
            diagnosticsSummary.textContent = `${t("snippetDiagnostics")} · ${t("snippetDiagnosticsHit")} ${counts.hit} · ${t("snippetDiagnosticsMiss")} ${counts.miss} · ${t("snippetDiagnosticsUnknown")} ${counts.unknown}` + (diagnostics.errors.length ? ` · ${t("snippetDiagnosticsError")} ${diagnostics.errors.length}` : "");
            diagnosticsBody.textContent = "";
            if (counts.selectors === 0 && diagnostics.errors.length === 0) {
                diagnosticsBody.appendChild(node("p", "sw-studio__diagnostics-empty", t("snippetDiagnosticsEmpty")));
            }
            diagnostics.rows.forEach((row) => {
                const line = node("div", "sw-studio__diagnostics-row is-" + row.verdict);
                const where = node("span", "sw-studio__diagnostics-line", `L${row.line}`);
                const selector = node("code", "sw-studio__diagnostics-selector", row.selector);
                // 三态文案静态引用（动态拼接键会被死键门禁拦截）
                const verdictLabel = row.verdict === "hit" ? t("snippetDiagnosticsHit")
                    : row.verdict === "miss" ? t("snippetDiagnosticsMiss") : t("snippetDiagnosticsUnknown");
                const verdict = node("span", "sw-studio__diagnostics-verdict", verdictLabel);
                verdict.dataset.verdict = row.verdict;
                if (row.atRule) where.title = `@${row.atRule}`;
                line.append(where, selector, verdict);
                diagnosticsBody.appendChild(line);
            });
            diagnostics.errors.forEach((error) => {
                const line = node("div", "sw-studio__diagnostics-row is-error");
                const where = node("span", "sw-studio__diagnostics-line", `L${error.line}:${error.column}`);
                const selector = node("code", "sw-studio__diagnostics-selector", error.message);
                const verdict = node("span", "sw-studio__diagnostics-verdict", t("snippetDiagnosticsError"));
                verdict.dataset.verdict = "error";
                line.append(where, selector, verdict);
                diagnosticsBody.appendChild(line);
            });
            if (diagnostics.truncated) {
                diagnosticsBody.appendChild(node("p", "sw-studio__diagnostics-empty", t("snippetDiagnosticsTruncated")));
            }
            diagnosticsDetails.hidden = false;
        }
        // T-7022：左栏空态/渲染——无基线（新建草稿）明确空态；有基线显式渲染
        // 已保存代码（baseline.type + original），绝不冒用 baseline 原始样例标志；
        // 内容签名含观察环境，场景/宽度/主题切换两栏同步，输入草稿时左栏不闪动。
        if (!baseline) {
            savedPane.dataset.empty = "true";
            savedEmpty.hidden = false;
            savedCanvas.hidden = true;
        } else {
            savedPane.dataset.empty = "false";
            savedEmpty.hidden = true;
            savedCanvas.hidden = false;
            const savedKey = [baseline.id, baseline.type, original, dark, previewScene, previewWidth].join("\u0000");
            if (savedRenderKey !== savedKey) {
                savedRenderKey = savedKey;
                previewSaved.render({type: baseline.type, content: original, dark, scene: previewScene, width: previewWidth});
            }
        }
        // Compare uses the selected saved code, not a second unscoped host style.
        preview.render({type: draft.type, content, dark, scene: previewScene, width: previewWidth, category: draft.category || ""});
        applyPreviewZoom(previewZoomLevel);
    }
    function changed() {
        revision += 1;
        draft = {...draft, name: nameInput.value, type: typeSelect.value, content: editor.value};
        draft.disabledInPublish = publishInput.checked;
        syncFields();
        scheduleDraftHistoryCommit();
        clearTimeout(previewTimer);
        previewTimer = win.setTimeout(() => renderPreview(), 250);
    }
    nameInput.addEventListener("input", changed);
    typeSelect.addEventListener("change", () => {
        changed();
        // T-6957：类型切换是离散事务，立即落账不等待合并窗口
        commitDraftHistory();
    });
    editor.addEventListener("input", changed);
    // T-7410 / T-7478 / T-7573: 代码编辑器 Tab 缩进、⌘⇧C 复制、⌘Enter 格式化与 ⌘F 查找流；Escape 优先跳出代码编辑态消灭键盘陷阱
    editor.addEventListener("keydown", (event) => {
        // T-7573: WCAG 2.1.2 代码编辑器键盘陷阱消除——Escape 优先失焦进入容器导航态，
        // 阻止事件冒泡到主工作室关闭守卫，避免误关工作室
        if (event.key === "Escape" && !event.ctrlKey && !event.altKey && !event.metaKey && !composing) {
            event.preventDefault();
            event.stopPropagation();
            if (findBar && !findBar.hidden && typeof findCloseButton?.click === "function") {
                findCloseButton.click();
                return;
            }
            editor.blur();
            if (typeof editorFrame?.focus === "function") {
                try { editorFrame.focus({preventScroll: true}); } catch (_) { editorFrame.focus(); }
            }
            return;
        }
        if (event.key === "Tab" && !event.ctrlKey && !event.altKey && !event.metaKey && !composing) {
            event.preventDefault();
            const start = editor.selectionStart;
            const end = editor.selectionEnd;
            const val = editor.value;

            // T-7495: 多行选区批量缩进或反向退格
            if (start !== end && val.substring(start, end).includes("\n")) {
                const lineStart = val.lastIndexOf("\n", start - 1) + 1;
                let lineEnd = val.indexOf("\n", end);
                if (lineEnd === -1) lineEnd = val.length;
                const lines = val.substring(lineStart, lineEnd).split("\n");
                let deltaFirst = 0;
                let deltaTotal = 0;

                const processed = lines.map((line, idx) => {
                    if (event.shiftKey) {
                        let cut = 0;
                        if (line.startsWith("  ")) cut = 2;
                        else if (line.startsWith(" ") || line.startsWith("\t")) cut = 1;
                        if (idx === 0) deltaFirst = cut;
                        deltaTotal += cut;
                        return line.slice(cut);
                    } else {
                        if (idx === 0) deltaFirst = 2;
                        deltaTotal += 2;
                        return "  " + line;
                    }
                });

                editor.value = val.substring(0, lineStart) + processed.join("\n") + val.substring(lineEnd);
                if (event.shiftKey) {
                    editor.selectionStart = Math.max(lineStart, start - deltaFirst);
                    editor.selectionEnd = Math.max(lineStart, end - deltaTotal);
                } else {
                    editor.selectionStart = start + deltaFirst;
                    editor.selectionEnd = end + deltaTotal;
                }
                changed();
                return;
            }

            // 单行光标或选区 Shift+Tab 反向退格
            if (event.shiftKey) {
                const lineStart = val.lastIndexOf("\n", start - 1) + 1;
                const line = val.substring(lineStart);
                let cut = 0;
                if (line.startsWith("  ")) cut = 2;
                else if (line.startsWith(" ") || line.startsWith("\t")) cut = 1;
                if (cut > 0) {
                    editor.value = val.substring(0, lineStart) + line.slice(cut);
                    editor.selectionStart = Math.max(lineStart, start - cut);
                    editor.selectionEnd = Math.max(lineStart, end - cut);
                    changed();
                }
                return;
            }

            editor.value = val.substring(0, start) + "  " + val.substring(end);
            editor.selectionStart = editor.selectionEnd = start + 2;
            changed();
            return;
        }
        if ((event.ctrlKey || event.metaKey) && !event.altKey && !composing) {
            if (event.shiftKey && String(event.key).toLowerCase() === "c") {
                event.preventDefault();
                event.stopPropagation();
                copyText(draft.content || editor.value);
                setStatus(t("snippetCopied") || "已复制代码片段", "ready");
                return;
            }
            if (event.key === "Enter") {
                event.preventDefault();
                event.stopPropagation();
                formatButton.click();
                return;
            }
            if (String(event.key).toLowerCase() === "f") {
                event.preventDefault();
                event.stopPropagation();
                toggleFindBar();
                return;
            }
        }
    });
    let editorScrollFrame = 0;
    editor.addEventListener("scroll", () => {
        if (editorScrollFrame) return;
        editorScrollFrame = requestAnimationFrame(() => {
            editorScrollFrame = 0;
            lineNumbers.scrollTop = editor.scrollTop;
        });
    }, {passive: true});
    root.addEventListener("keydown", (event) => {
        if ((event.ctrlKey || event.metaKey) && String(event.key).toLowerCase() === "s" && !event.isComposing) {
            event.preventDefault();
            event.stopPropagation();
            if (!saveButton.disabled) {
                saveButton.click();
            } else {
                setStatus(t("snippetAlreadySaved") || t("snippetSaved"), "ready");
            }
        }
        // T-7499: Ctrl/Cmd+Shift+D 或 Alt+D 快捷切换 CSS 样式诊断抽屉
        if (!event.isComposing && (((event.ctrlKey || event.metaKey) && event.shiftKey && String(event.key).toLowerCase() === "d") || (event.altKey && String(event.key).toLowerCase() === "d"))) {
            if (!diagnosticsDetails.hidden) {
                event.preventDefault();
                event.stopPropagation();
                diagnosticsDetails.open = !diagnosticsDetails.open;
            }
        }
    });
    // T-6957：输入法组合期内不落账（组合提交后才结算事务）；编辑器聚焦时接管
    // 原生撤销快捷键，走统一草稿历史。
    [nameInput, editor].forEach((field) => {
        field.addEventListener("compositionstart", () => { composing = true; });
        field.addEventListener("compositionend", () => {
            composing = false;
            commitDraftHistory();
        });
        field.addEventListener("blur", () => {
            if (!composing) commitDraftHistory();
        });
        field.addEventListener("keydown", (event) => {
            if ((event.ctrlKey || event.metaKey) && String(event.key).toLowerCase() === "y" && !event.shiftKey && !composing) {
                event.preventDefault();
                redoDraft();
                return;
            }
            if (!(event.ctrlKey || event.metaKey) || String(event.key).toLowerCase() !== "z" || composing) return;
            event.preventDefault();
            if (event.shiftKey) redoDraft();
            else undoDraft();
        });
    });
    const dirty = () => baseline
        ? draft.name !== baseline.name || draft.type !== baseline.type || draft.content !== baseline.content || draft.disabledInPublish !== (baseline.disabledInPublish === true)
            || Boolean(session.metadata && snippetMetadataSignature(session.metadata) !== snippetMetadataSignature(
                snippetGroups.metadata?.entries.find((entry) => entry.snippetId === baseline.id)))
        : Boolean(draft.name || draft.content || draft.disabledInPublish === true || session.metadata?.alias
            || session.metadata?.summary || session.metadata?.pinned || session.metadata?.tags?.some((tag) => tag.trim()));
    // T-6957：统一草稿历史（名称/类型/正文事务）——50 步 + 512 KiB 字节预算；
    // 切片（choose 身份变化）重置、保存（同 id choose）保留；IME 组合期内不落账；
    // 撤销/重做把状态写回真实控件后经 changed() 同步，dirty 相对新 baseline 重算。
    let draftHistory = createDraftHistory({name: "", type: "css", content: "", disabledInPublish: false});
    let draftHistorySignature = "";
    let historyTimer = 0;
    let composing = false;
    let suppressDraftHistory = false;
    const DRAFT_HISTORY_SETTLE_MS = 600;
    const historyState = () => ({name: nameInput.value, type: typeSelect.value, content: editor.value, disabledInPublish: publishInput.checked});
    const commitDraftHistory = () => {
        if (suppressDraftHistory) return;
        if (historyTimer) { win.clearTimeout(historyTimer); historyTimer = 0; }
        draftHistory = pushDraftHistory(draftHistory, historyState());
    };
    const scheduleDraftHistoryCommit = () => {
        if (suppressDraftHistory || composing) return;
        if (historyTimer) win.clearTimeout(historyTimer);
        historyTimer = win.setTimeout(commitDraftHistory, DRAFT_HISTORY_SETTLE_MS);
    };
    const resetDraftHistory = (signature) => {
        if (historyTimer) { win.clearTimeout(historyTimer); historyTimer = 0; }
        composing = false;
        draftHistorySignature = signature;
        draftHistory = createDraftHistory(historyState());
    };
    const undoDraft = () => {
        if (composing) return;
        commitDraftHistory();
        const result = undoDraftHistory(draftHistory);
        if (!result.state) return;
        draftHistory = result.history;
        suppressDraftHistory = true;
        nameInput.value = result.state.name;
        typeSelect.value = result.state.type;
        editor.value = result.state.content;
        publishInput.checked = result.state.disabledInPublish === true;
        changed();
        suppressDraftHistory = false;
    };
    const redoDraft = () => {
        if (composing) return;
        commitDraftHistory();
        const result = redoDraftHistory(draftHistory);
        if (!result.state) return;
        draftHistory = result.history;
        suppressDraftHistory = true;
        nameInput.value = result.state.name;
        typeSelect.value = result.state.type;
        editor.value = result.state.content;
        publishInput.checked = result.state.disabledInPublish === true;
        changed();
        suppressDraftHistory = false;
    };
    // T-6959：查找条逻辑——字面命中、选区导航、两步替换全部（单事务落账）。
    function toggleFindBar() {
        if (!findBar) return;
        findBar.hidden = !findBar.hidden;
        findToggleButton.setAttribute("aria-expanded", String(!findBar.hidden));
        if (!findBar.hidden) {
            refreshFindMatches();
            try { findQueryInput.focus({preventScroll: true}); } catch (_) { findQueryInput.focus(); }
        } else {
            findMatches = [];
            findCursor = -1;
            replaceArmed = false;
        }
    }
    function refreshFindMatches() {
        findMatches = findDraftMatches(editor.value, findQueryInput ? findQueryInput.value : "");
        findCursor = findMatches.length > 0 ? 0 : -1;
        if (findCountLabel) {
            findCountLabel.textContent = findMatches.length > 0
                ? `${findCursor + 1}/${findMatches.length}`
                : (findQueryInput && findQueryInput.value ? t("snippetFindNone") : "");
        }
        // 更新查询只同步选区；用户显式跳转命中时才聚焦编辑区。
        if (findMatches.length > 0) selectFindMatch(findMatches[0], false);
    }
    function selectFindMatch(match, focus = true) {
        if (!match) return;
        try {
            if (focus) editor.focus({preventScroll: true});
            editor.setSelectionRange(match.start, match.end);
        } catch (_) { /* 极端宿主无选区能力时静默 */ }
    }
    function moveFindCursor(delta) {
        if (findMatches.length === 0) return;
        findCursor = (findCursor + delta + findMatches.length) % findMatches.length;
        if (findCountLabel) findCountLabel.textContent = `${findCursor + 1}/${findMatches.length}`;
        selectFindMatch(findMatches[findCursor]);
    }
    function applyReplaceAll(replaceAllButton) {
        if (composingFindInputs.size || composing) return;
        const query = findQueryInput ? findQueryInput.value : "";
        const matches = findDraftMatches(editor.value, query);
        if (matches.length === 0) return;
        if (!replaceArmed) {
            // 两步确认：先展示数量，再次点击才修改草稿
            replaceArmed = true;
            replaceAllButton.textContent = t("snippetFindConfirm").replace("{x}", String(matches.length));
            return;
        }
        replaceArmed = false;
        replaceAllButton.textContent = t("snippetFindReplaceAll");
        commitDraftHistory();
        const result = replaceDraftMatches(editor.value, query, findReplaceInput ? findReplaceInput.value : "");
        suppressDraftHistory = true;
        editor.value = result.content;
        changed();
        suppressDraftHistory = false;
        commitDraftHistory();
        setStatus(t("snippetFindDone").replace("{x}", String(result.count)), "ready");
        refreshFindMatches();
    }
    // T-6956：脏稿不再同步 confirm 强制放弃，改三选一待执行意图：
    // 保存并继续（成功才导航一次）/ 放弃（零写入放行）/ 取消（默认聚焦，零写入）。
    const leave = createLeaveIntentCoordinator();
    const guardLeave = (run) => {
        const verdict = leave.requestLeave(dirty(), busy, run);
        if (verdict.action === "confirm") openLeaveDialog();
        return verdict.action === "run";
    };
    function openLeaveDialog() {
        if (leave.isSaving()) return;
        let handled = false;
        const dialog = new Dialog({
            title: t("snippetLeaveTitle"),
            content: '<div class="sw-studio__leave"></div>',
            width: "min(440px, 92vw)",
            destroyCallback: () => {
                if (!handled) {
                    handled = true;
                    leave.cancel();
                }
            },
        });
        mountPlatformDialogTitleWrap(dialog.element, t("snippetLeaveTitle") || "未保存的改动", "", "iconCode");
        mountPlatformDialogCloseHint(dialog.element, locale.i18n.platformCloseHint || "to close");
        const box = dialog.element.querySelector(".sw-studio__leave");
        if (!box) { dialog.destroy(); return; }
        const message = node("p", "sw-studio__leave-message", t("snippetLeaveMessage"));
        const actions = node("div", "sw-studio__leave-actions");
        const saveChoice = node("button", "b3-button b3-button--text", t("snippetLeaveSave"));
        const discardChoice = node("button", "b3-button b3-button--cancel", t("snippetLeaveDiscard"));
        const cancelChoice = node("button", "b3-button b3-button--text", t("cancel"));
        saveChoice.addEventListener("click", () => {
            handled = true;
            saveChoice.disabled = true;
            discardChoice.disabled = true;
            void leave.confirmSave(async () => (await mutate("save")) === true).then((result) => {
                dialog.destroy();
                if (!result.saved) {
                    setStatus(t("snippetLeaveSaveFailed"), "error");
                    try { editor.focus({preventScroll: true}); } catch (_) { editor.focus(); }
                }
            });
        });
        discardChoice.addEventListener("click", () => {
            handled = true;
            leave.confirmDiscard();
            dialog.destroy();
        });
        cancelChoice.addEventListener("click", () => {
            handled = true;
            leave.cancel();
            dialog.destroy();
            try { editor.focus({preventScroll: true}); } catch (_) { editor.focus(); }
        });
        actions.append(saveChoice, discardChoice, cancelChoice);
        box.append(message, actions);
        dialog.element.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                cancelChoice.click();
                return;
            }
            if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
                const choiceBtns = [saveChoice, discardChoice, cancelChoice].filter((b) => !b.disabled);
                const idx = choiceBtns.indexOf(doc.activeElement);
                if (idx >= 0) {
                    event.preventDefault();
                    const nextIdx = (idx + (event.key === "ArrowRight" ? 1 : -1) + choiceBtns.length) % choiceBtns.length;
                    choiceBtns[nextIdx]?.focus({preventScroll: true});
                }
            }
        });
        // 默认聚焦取消——三选一里最安全的动作
        cancelChoice.focus({preventScroll: true});
    }

    // T-6958：保存冲突界面——编辑基线/本地草稿/最新读取版本的差异预览与四出口；
    // 继续编辑与取消零写入，保留禁用副本不改冲突原件，放弃并重载走只读重取。
    async function openConflictDialog() {
        let latest = null;
        try { latest = await store.read(); } catch (_) { latest = null; }
        if (disposed) return;
        const latestEntry = latest ? latest.find((item) => item.id === baseline?.id) || null : null;
        const dialog = new Dialog({
            title: t("snippetConflictTitle"),
            content: '<div class="sw-studio__conflict"></div>',
            width: "min(560px, 94vw)",
        });
        mountPlatformDialogTitleWrap(dialog.element, t("snippetConflictTitle") || "检测到冲突", "", "iconCode");
        mountPlatformDialogCloseHint(dialog.element, locale.i18n.platformCloseHint || "to close");
        const box = dialog.element.querySelector(".sw-studio__conflict");
        if (!box) { dialog.destroy(); return; }
        const message = node("p", "sw-studio__conflict-message", t("snippetConflictMessage"));
        const diffBox = node("div", "sw-studio__conflict-diff");
        diffBox.tabIndex = 0;
        diffBox.setAttribute("role", "region");
        diffBox.setAttribute("aria-label", t("snippetConflictTitle") || "差异对比");
        diffBox.addEventListener("keydown", (e) => {
            if (e.target !== diffBox) return;
            if (e.key === "ArrowDown") { e.preventDefault(); diffBox.scrollTop += 32; }
            else if (e.key === "ArrowUp") { e.preventDefault(); diffBox.scrollTop -= 32; }
            else if (e.key === "PageDown") { e.preventDefault(); diffBox.scrollTop += 160; }
            else if (e.key === "PageUp") { e.preventDefault(); diffBox.scrollTop -= 160; }
        });
        if (latestEntry) {
            const diff = buildSnippetDiff(latestEntry.content || "", draft.content || "");
            const summary = summarizeDiff(latestEntry.content || "", draft.content || "", diff);
            const head = node("p", "sw-studio__conflict-summary", t("snippetConflictAdded").replace("{x}", String(summary.added))
                + " · " + t("snippetConflictRemoved").replace("{x}", String(summary.removed))
                + (diff.degraded ? " · " + t("snippetDiffDegraded") : ""));
            diffBox.append(head);
            const cap = Math.min(diff.rows.length, 60);
            for (let i = 0; i < cap; i++) {
                const row = diff.rows[i];
                const line = node("div", "sw-studio__conflict-row is-" + row.type, (row.type === "ins" ? "+ " : row.type === "del" ? "- " : "  ") + row.text);
                diffBox.appendChild(line);
            }
            if (diff.rows.length > cap) diffBox.append(node("p", "sw-studio__conflict-more", t("snippetDiffMore").replace("{x}", String(diff.rows.length - cap))));
        } else {
            diffBox.append(node("p", "sw-studio__conflict-message", t("snippetConflictGone")));
        }
        const actions = node("div", "sw-studio__conflict-actions");
        const continueButton = node("button", "b3-button b3-button--text", t("snippetConflictContinue"));
        continueButton.addEventListener("click", () => { dialog.destroy(); focusEditor(); });
        const cancelButton = node("button", "b3-button b3-button--text", t("cancel"));
        cancelButton.addEventListener("click", () => { dialog.destroy(); focusEditor(); });
        const copyButton = node("button", "b3-button b3-button--text", t("snippetConflictCopy"));
        copyButton.addEventListener("click", async () => {
            copyButton.disabled = true;
            const copyId = newId();
            const input = buildConflictCopyEntry(latest, {name: draft.name, type: draft.type, content: draft.content}, copyId)
                || {id: copyId, name: nextConflictCopyName([], draft.name), type: draft.type, content: draft.content, enabled: false};
            busy = true;
            try {
                const next = await store.mutate(null, "save", input);
                if (disposed) return;
                snippets = next;
                setStatus(t("snippetSaved"), "ready");
                dialog.destroy();
                // T-7044：目录重绘走 pickerRefresh 钩子（openPicker 注册、closePicker
                // 摘除）。此处曾调用未定义的局部 render() 抛 ReferenceError，被本层
                // catch 捕获后把已成功写入误报成失败——刷新失败路径只属于 store.mutate。
                if (pickerRefresh) pickerRefresh();
                focusEditor();
            } catch (error) {
                copyButton.disabled = false;
                showErrorStatus(error);
            } finally { busy = false; if (!disposed) syncFields(); }
        });
        const reloadButton = node("button", "b3-button b3-button--cancel", t("snippetConflictReload"));
        reloadButton.addEventListener("click", () => {
            // T-7025（ADR 0100）D1：冲突放弃重载——被丢弃的本地草稿登记入站
            //（冲突副本路径已另存禁用副本，不重复入站）。
            if (recycle && draft.content) {
                try {
                    const dropped = buildRecycleEntry({origin: "conflict", snippetId: baseline?.id || "", name: draft.name, type: draft.type, content: draft.content}, Date.now());
                    if (dropped) recycle.save(appendRecycleEntry(recycle.load(), dropped));
                } catch (_) { /* 登记失败不影响只读重载 */ }
            }
            dialog.destroy();
            if (latestEntry) {
                choose(latestEntry, latestEntry);
                focusEditor();
            } else {
                void load(true).finally(() => focusEditor());
            }
        });
        actions.append(continueButton, copyButton, reloadButton, cancelButton);
        box.append(message, diffBox, actions);
        dialog.element.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                cancelButton.click();
                return;
            }
            if (event.key === "Tab") {
                const focusableList = [diffBox, continueButton, copyButton, reloadButton, cancelButton].filter((el) => el && !el.disabled);
                if (focusableList.length > 0) {
                    const idx = focusableList.indexOf(doc.activeElement);
                    if (event.shiftKey) {
                        if (idx <= 0) {
                            event.preventDefault();
                            focusableList[focusableList.length - 1]?.focus({preventScroll: true});
                        }
                    } else {
                        if (idx === -1 || idx >= focusableList.length - 1) {
                            event.preventDefault();
                            focusableList[0]?.focus({preventScroll: true});
                        }
                    }
                }
                return;
            }
            if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
                const conflictBtns = [continueButton, copyButton, reloadButton, cancelButton].filter((b) => !b.disabled);
                const idx = conflictBtns.indexOf(doc.activeElement);
                if (idx >= 0) {
                    event.preventDefault();
                    const nextIdx = (idx + (event.key === "ArrowRight" ? 1 : -1) + conflictBtns.length) % conflictBtns.length;
                    conflictBtns[nextIdx]?.focus({preventScroll: true});
                }
            }
        });
        cancelButton.focus({preventScroll: true});
    }
    function choose(value, native) {
        cancelGistRequest(false);
        gistPreview = null;
        gistPreviewBox.replaceChildren();
        aiGeneration += 1;
        ai.cancel();
        cleanupAIThinking(true);
        aiButton.disabled = true;
        cancelAIButton.disabled = true;
        candidate = null;
        aiHistory = [];
        acceptButton.disabled = true;
        contextInputs.code.checked = false;
        contextInputs.history.checked = false;
        aiConsentInput.checked = false;
        acceptButton.hidden = modeSelect.value === "explain";
        aiResult.hidden = true;
        aiResultHeader.hidden = true;
        aiEmpty.hidden = false;
        aiResult.value = "";
        aiResultMeta.textContent = "";
        activeDiff = null;
        activeHunkAccepted = [];
        hideAIDiffPanel();
        setAIStatus(t("snippetAIIdle"));
        baseline = native ? {...native} : null;
        session.metadata = native ? null : {alias: value.alias || "", tags: value.tags || [], summary: value.summary || value.description || "", pinned: false};
        if (native?.id) session.recentIds = rememberRecentSnippet(session.recentIds, native.id);
        selectedSource = native ? "native" : value.source || "draft";
        draft = {
            id: native?.id || "",
            name: value.name || "",
            type: value.type || "css",
            content: value.content || "",
            enabled: native?.enabled === true,
            disabledInPublish: native?.disabledInPublish === true,
        };
        gistSourceUrl = value.sourceUrl || "";
        session.gistSourceUrl = gistSourceUrl;
        gistUrlInput.value = gistSettings.links[draft.id] || gistSourceUrl;
        gistDescriptionInput.value = "";
        // T-6957：仅身份变化时重置草稿历史——保存（同 id choose）保留历史，
        // 撤销到保存前内容时 dirty 相对新 baseline 真实变化。
        const identity = native?.id || `draft:${value.source || "draft"}:${value.name}:${value.type}`;
        if (identity !== draftHistorySignature) {
            resetDraftHistory(identity);
        }
        original = native?.content || "";
        description.textContent = value.description || t("snippetDescription");
        revision += 1;
        showOriginal = false;
        compareButton.setAttribute("aria-pressed", "false");
        syncFields();
        renderPreview();
    }
    async function readStudioSnapshot() {
        if (typeof store.readSnapshot === "function") return store.readSnapshot();
        const current = await store.read();
        return {snippets: current, settings: {
            enabledCSS: masterFlags.enabledCSS === true,
            enabledJS: masterFlags.enabledJS === true,
        }};
    }
    function applyStudioSnapshot(snapshot, reselect = true) {
        snippets = Array.isArray(snapshot?.snippets) ? snapshot.snippets : [];
        reconcileLoadedSnippetGroups();
        if (snapshot?.settings && typeof snapshot.settings.enabledCSS === "boolean" && typeof snapshot.settings.enabledJS === "boolean") {
            masterFlags = {enabledCSS: snapshot.settings.enabledCSS, enabledJS: snapshot.settings.enabledJS};
        }
        refreshSnapshotSig();
        pickerRefresh?.();
        if (reselect) {
            const selected = baseline?.id ? snippets.find((item) => item.id === baseline.id) || null : null;
            choose(selected || {name: "", type: "css", content: ""}, selected);
        } else {
            syncFields();
        }
    }
    function restoreActionLabel(actionName) {
        return t({add: "snippetRestoreAdd", replace: "snippetRestoreReplace", delete: "snippetRestoreDelete", keep: "snippetRestoreKeep"}[actionName] || "snippetRestoreKeep");
    }
    function restoreRowText(row) {
        const item = row.after || row.before || {};
        const name = item.name || row.id;
        return `${restoreActionLabel(row.action)} · ${name} · ${item.type ? item.type.toUpperCase() : ""}`;
    }
    async function exportBackup() {
        if (busy || loading || loadFailed || disposed) return;
        try {
            const snapshot = await readStudioSnapshot();
            const backup = buildSnippetBackup(snapshot, {source: "native"});
            const stamp = new Date(backup.createdAt).toISOString().replace(/[:.]/g, "-");
            download(`siyuan-snippets-${stamp}.json`, JSON.stringify(backup, null, 2), "application/json");
            setStatus(t("snippetBackupHint"), "ready");
        } catch (error) {
            showErrorStatus(error);
        }
    }
    async function openRestorePreview(backup) {
        if (restoreDialog || busy || loading || loadFailed || disposed) return;
        let current;
        try {
            current = await readStudioSnapshot();
        } catch (error) {
            setStatus(errorText(error), "error");
            return;
        }
        if (disposed) return;
        const diff = diffSnippetBackup(current, backup);
        const dialog = new Dialog({
            title: t("snippetRestorePreview"),
            content: '<div class="sw-studio__restore"></div>',
            width: "min(680px, 96vw)",
        });
        mountPlatformDialogTitleWrap(dialog.element, t("snippetRestorePreview") || "恢复备份预览", "", "iconHistory");
        mountPlatformDialogCloseHint(dialog.element, locale.i18n.platformCloseHint || "to close");
        restoreDialog = dialog;
        const box = dialog.element.querySelector(".sw-studio__restore");
        if (!box) { dialog.destroy(); restoreDialog = null; return; }
        const summary = node("p", "sw-studio__restore-summary", `${t("snippetRestorePreview")} · ${t("snippetDiffFindings").replace("{n}", String(diff.summary.changed))}`);
        const list = node("div", "sw-studio__restore-list");
        const changedRows = diff.rows.filter((row) => row.action !== "keep");
        changedRows.forEach((row) => {
            const label = node("label", `sw-studio__restore-row is-${row.action}`);
            const input = node("input");
            input.type = "checkbox";
            input.checked = true;
            input.dataset.snippetId = row.id;
            input.dataset.restoreAction = row.action;
            input.setAttribute("aria-label", restoreRowText(row));
            label.append(input, node("span", "", restoreRowText(row)));
            list.appendChild(label);
        });
        if (changedRows.length === 0) list.appendChild(node("p", "sw-studio__restore-empty", t("snippetRestoreEmpty")));
        let settingsInput = null;
        if (diff.summary.settingsChanged) {
            const settingsLabel = node("label", "sw-studio__restore-settings");
            settingsInput = node("input");
            settingsInput.type = "checkbox";
            settingsInput.checked = true;
            settingsInput.setAttribute("aria-label", t("snippetRestoreSettings"));
            settingsLabel.append(settingsInput, node("span", "", t("snippetRestoreSettings")));
            list.appendChild(settingsLabel);
        }
        const hint = node("p", "sw-studio__hint", t("snippetRestoreOneShot"));
        const actions = node("div", "sw-studio__restore-actions");
        const cancelButton = node("button", "b3-button b3-button--text", t("snippetRestoreCancel"));
        const confirmButton = node("button", "b3-button b3-button--cancel", t("snippetRestoreConfirm"));
        const close = () => { dialog.destroy(); restoreDialog = null; };
        cancelButton.addEventListener("click", close);
        confirmButton.addEventListener("click", () => {
            const ids = new Set(Array.from(list.querySelectorAll("input[data-snippet-id]:checked")).map((input) => input.dataset.snippetId));
            const restoreSettings = settingsInput ? settingsInput.checked : false;
            if (ids.size === 0 && !restoreSettings) {
                setStatus(t("snippetRestoreNoSelection"), "blocked");
                return;
            }
            close();
            guardLeave(() => { void performRestore(backup, current, ids, restoreSettings); });
        });
        actions.append(cancelButton, confirmButton);
        box.append(summary, list, hint, actions);
        dialog.element.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                close();
                return;
            }
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                event.preventDefault();
                event.stopPropagation();
                confirmButton.click();
                return;
            }
            if ((event.ctrlKey || event.metaKey) && String(event.key).toLowerCase() === "a" && !event.isComposing) {
                event.preventDefault();
                event.stopPropagation();
                const checkboxes = Array.from(list.querySelectorAll('input[type="checkbox"]'));
                if (checkboxes.length > 0) {
                    const allChecked = checkboxes.every((cb) => cb.checked);
                    checkboxes.forEach((cb) => { cb.checked = !allChecked; });
                }
                return;
            }
            if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
                const buttons = [cancelButton, confirmButton].filter((b) => !b.disabled);
                const idx = buttons.indexOf(doc.activeElement);
                if (idx >= 0) {
                    event.preventDefault();
                    const nextIdx = (idx + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
                    buttons[nextIdx]?.focus({preventScroll: true});
                }
            }
            if (["ArrowUp", "ArrowDown"].includes(event.key)) {
                const checkboxes = Array.from(list.querySelectorAll('input[type="checkbox"]'));
                const idx = checkboxes.indexOf(doc.activeElement);
                if (idx >= 0) {
                    event.preventDefault();
                    event.stopPropagation();
                    const nextIdx = (idx + (event.key === "ArrowDown" ? 1 : -1) + checkboxes.length) % checkboxes.length;
                    checkboxes[nextIdx]?.focus({preventScroll: true});
                    return;
                }
            }
            if (event.key === "Home" || event.key === "End") {
                const checkboxes = Array.from(list.querySelectorAll('input[type="checkbox"]'));
                const idx = checkboxes.indexOf(doc.activeElement);
                if (idx >= 0 && checkboxes.length > 0) {
                    event.preventDefault();
                    event.stopPropagation();
                    const target = event.key === "Home" ? checkboxes[0] : checkboxes[checkboxes.length - 1];
                    target?.focus({preventScroll: true});
                    return;
                }
            }
        });
        cancelButton.focus({preventScroll: true});
    }
    async function performRestore(backup, expectedCurrent, ids, restoreSettings) {
        if (busy || loading || loadFailed || disposed) return false;
        let latest;
        try {
            latest = await readStudioSnapshot();
        } catch (error) {
            setStatus(errorText(error), "error");
            return false;
        }
        const expectedSignature = snippetSnapshotSignature(expectedCurrent);
        if (snippetSnapshotSignature(latest) !== expectedSignature) {
            setStatus(t("snippetRestoreConflict"), "error");
            return false;
        }
        const plan = buildSnippetRestorePlan(latest, backup, {ids, restoreSettings});
        if (plan.selected.length === 0 && !restoreSettings) {
            setStatus(t("snippetRestoreNoSelection"), "blocked");
            return false;
        }
        const undoEntry = buildSnippetBackup(latest, {source: "undo"});
        busy = true;
        setStatus(t("snippetRestorePending"), "busy");
        syncFields();
        try {
            if (typeof store.restoreSnapshot !== "function") throw new Error("snippet-restore-unsupported");
            const confirmed = await store.restoreSnapshot(expectedSignature, plan.snapshot);
            if (disposed) return false;
            if (undoEntry) {
                restoreUndoStack = [...restoreUndoStack, undoEntry].slice(-RESTORE_UNDO_LIMIT);
                persistRestoreUndoStack();
            }
            applyStudioSnapshot(confirmed, true);
            setStatus(t("snippetRestoreDone"), "ready");
            return true;
        } catch (error) {
            if (!disposed) setStatus(error?.writeLanded ? t("snippetRestorePending") : errorText(error), "error");
            return false;
        } finally {
            busy = false;
            if (!disposed) syncFields();
        }
    }
    async function undoRestore() {
        const undo = restoreUndoStack[restoreUndoStack.length - 1] || restoreUndo;
        if (!undo || busy || loading || loadFailed || disposed) return false;
        let current;
        try {
            current = await readStudioSnapshot();
        } catch (error) {
            setStatus(errorText(error), "error");
            return false;
        }
        busy = true;
        setStatus(t("snippetRestorePending"), "busy");
        syncFields();
        try {
            if (typeof store.restoreSnapshot !== "function") throw new Error("snippet-restore-unsupported");
            const confirmed = await store.restoreSnapshot(snippetSnapshotSignature(current), undo);
            if (disposed) return false;
            applyStudioSnapshot(confirmed, true);
            restoreUndoStack = restoreUndoStack.slice(0, Math.max(0, restoreUndoStack.length - 1));
            persistRestoreUndoStack();
            setStatus(t("snippetRestoreUndone"), "ready");
            return true;
        } catch (error) {
            if (!disposed) setStatus(error?.writeLanded ? t("snippetRestorePending") : errorText(error), "error");
            return false;
        } finally {
            busy = false;
            if (!disposed) syncFields();
        }
    }
    async function refreshExternal() {
        if (disposed || busy || loading) return;
        try {
            const snapshot = await readStudioSnapshot();
            const signature = snippetSnapshotSignature(snapshot);
            if (signature === lastSnapshotSignature) return;
            if (dirty()) {
                setStatus(t("snippetRefreshExternal"), "warn");
                return;
            }
            applyStudioSnapshot(snapshot, true);
            setStatus(t("snippetRefreshExternal"), "ready");
        } catch (_) { /* external notification is advisory; manual refresh remains available */ }
    }
    async function load(reselect = false) {
        const requestGeneration = ++loadGeneration;
        loading = true;
        setStatus(t("snippetLoading"), "loading");
        syncFields();
        try {
            const result = await store.read();
            if (disposed || requestGeneration !== loadGeneration) return;
            snippets = result;
            reconcileLoadedSnippetGroups();
            refreshSnapshotSig();
            loadFailed = false;
            if (reselect && baseline) {
                const current = snippets.find((item) => item.id === baseline.id);
                choose(current || {name: "", type: "css", content: ""}, current || null);
            }
            pickerRefresh?.();
            setStatus(`${t("snippetLoaded")} ${snippets.length}`, "ready");
        } catch (error) {
            if (disposed || requestGeneration !== loadGeneration) return;
            loadFailed = true;
            setStatus(errorText(error), "error");
        } finally {
            if (requestGeneration === loadGeneration) {
                loading = false;
                if (!disposed) syncFields();
            }
        }
    }
    function newId() {
        const now = new Date();
        const pad = (value) => String(value).padStart(2, "0");
        const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
        const bytes = new Uint8Array(7);
        win.crypto.getRandomValues(bytes);
        return `${stamp}-${Array.from(bytes, (byte) => (byte % 36).toString(36)).join("")}`;
    }
    async function mutate(actionName) {
        if (busy || loading || loadFailed || disposed) return false;
        if (actionName === "delete" && !await confirmStudioDialog(t("snippetDelete"), t("snippetConfirmDelete"))) return false;
        if (busy || loading || loadFailed || disposed) return false;
        if (actionName === "toggle" && dirty()) { setStatus(t("snippetSaveFirst"), "blocked"); return false; }
        if (draft.type === "js" && (actionName === "toggle" && !baseline?.enabled || actionName === "save" && baseline?.enabled)) {
            if (!await confirmStudioDialog(t("snippetEnable"), t("snippetConfirmJS"))) return false;
            if (busy || loading || loadFailed || disposed) return false;
        }
        busy = true;
        setStatus(status.textContent, "busy");
        syncFields();
        const previous = baseline ? {...baseline} : null;
        const sourceUrl = gistSourceUrl;
        const metadata = readMetadataFields();
        const input = {...draft, id: baseline?.id || newId(), enabled: actionName === "toggle" ? !baseline?.enabled : baseline?.enabled === true};
        // T-7025（ADR 0100）D1/D2：写前捕获旧快照（overwrite=内容确有变化的旧版本 /
        // delete=删除前快照），原生写入确认成功后才登记；登记失败只影响回收站
        // 完整性，不回滚原生写入、不虚报原生操作失败。
        const recycleCandidate = recycle && previous && (actionName === "delete" || (actionName === "save" && previous.content !== input.content))
            ? buildRecycleEntry({origin: actionName === "delete" ? "delete" : "overwrite", snippetId: previous.id, name: previous.name, type: previous.type, content: previous.content}, Date.now())
            : null;
        const finishConfirmedMutation = (next) => {
            if (recycleCandidate && recycle) {
                try { recycle.save(appendRecycleEntry(recycle.load(), recycleCandidate)); } catch (_) {}
            }
            snippets = next;
            refreshSnapshotSig();
            const saved = actionName === "delete" ? null : next.find((item) => item.id === input.id) || null;
            const metadataSaved = !saved || persistSnippetMetadata(saved.id, metadata);
            reconcileLoadedSnippetGroups();
            const linkSaved = !saved || !sourceUrl || persistGistSettings(rememberGistLink(readGistSettings(), saved.id, sourceUrl));
            choose(saved || {name: "", type: "css", content: ""}, saved);
            if (!metadataSaved) {
                session.metadata = metadata;
                syncFields();
            }
            setStatus(t(input.type === "js" ? "snippetJSReload" : "snippetSaved") + (linkSaved && metadataSaved ? "" : " · " + t("snippetFailed")), linkSaved && metadataSaved ? "ready" : "warn");
            return metadataSaved;
        };
        try {
            const next = await store.mutate(previous, actionName, input);
            if (disposed) return false;
            return finishConfirmedMutation(next);
        } catch (error) {
            if (disposed) return false;
            // T-6958：写前比对或写后确认发现冲突——打开可决策冲突界面
            if (String(error?.message || "") === "snippet-conflict") {
                setStatus(errorText(error), "error");
                void openConflictDialog();
                return false;
            }
            // T-7045：写入可能已生效但回执未确认——待确认回执 + 只读核对；核对
            // 一致（save/toggle 须条目存在且名称内容一致；delete 须条目已消失）才
            // 登记回收站并给成功回执，未核对到则诚实停留并允许用户刷新后重试。
            if (error?.writeLanded && recycle) {
                setStatus(t("snippetPendingConfirm"), "busy");
                syncFields();
                try {
                    const latest = await store.read();
                    if (disposed) return false;
                    const landed = latest.find((item) => item.id === input.id);
                    const confirmedNow = actionName === "delete" ? !landed : (!!landed && landed.name === input.name && landed.content === input.content);
                    const confirmedAllFields = actionName === "delete"
                        ? confirmedNow
                        : (confirmedNow
                            && landed.type === input.type
                            && landed.enabled === input.enabled
                            && Boolean(landed.disabledInPublish) === Boolean(input.disabledInPublish));
                    if (confirmedAllFields) {
                        return finishConfirmedMutation(latest);
                    }
                } catch (_) { /* 核对失败走下方未确认回执 */ }
                setStatus(t("snippetPendingUnverified"), "error");
                return false;
            }
            setStatus(errorText(error), "error");
            return false;
        }
        finally { busy = false; if (!disposed) syncFields(); }
    }
    function download(filename, content, type) {
        const url = win.URL.createObjectURL(new Blob([content], {type: `${type};charset=utf-8`}));
        const anchor = node("a");
        anchor.href = url;
        anchor.download = filename.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").slice(0, 150);
        doc.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        win.setTimeout(() => win.URL.revokeObjectURL(url), 1000);
    }
    fileInput.addEventListener("change", () => {
        const file = fileInput.files?.[0];
        fileInput.value = "";
        if (!file) return;
        guardLeave(() => { void importFile(file); });
    });
    restoreInput.addEventListener("change", () => {
        const file = restoreInput.files?.[0];
        restoreInput.value = "";
        if (!file) return;
        void (async () => {
            try {
                if (file.size > SNIPPET_BACKUP_MAX_BYTES) throw new Error("snippet-backup-too-large");
                const text = await file.text();
                const backup = normalizeSnippetBackup(JSON.parse(text));
                if (!backup) throw new Error("snippet-backup-invalid");
                await openRestorePreview(backup);
            } catch (error) {
                showErrorStatus(error);
            }
        })();
    });
    // T-7300：JSON 片段包进入原生列表前必须显式选择导入策略。CSS/JS 单文件
    // 仍只进入当前禁用草稿；JSON 才会调用纯规划引擎并通过 restoreSnapshot
    // 一次性写回，避免逐条 mutate 造成半完成列表。
    function chooseImportMode(count) {
        importPlanCancel?.();
        return new Promise((resolve) => {
            let dialog;
            let closed = false;
            let keydown = () => {};
            const cleanup = () => {
                doc.removeEventListener("keydown", keydown, true);
                if (importPlanDialog === dialog) {
                    importPlanDialog = null;
                    importPlanCancel = null;
                }
            };
            try {
                dialog = new Dialog({
                    title: t("snippetImportPackage"),
                    content: '<div class="sw-studio__import-plan"></div>',
                    width: "min(520px, 94vw)",
                    destroyCallback: () => {
                        cleanup();
                        if (!closed) {
                            closed = true;
                            resolve(null);
                        }
                    },
                });
                mountPlatformDialogTitleWrap(dialog.element, t("snippetImportPackage") || "导入代码片段", "", "iconUpload");
                mountPlatformDialogCloseHint(dialog.element, locale.i18n.platformCloseHint || "to close");
            } catch (_) {
                resolve(null);
                return;
            }
            importPlanDialog = dialog;
            const box = dialog.element?.querySelector?.(".sw-studio__import-plan");
            if (!box) {
                dialog.destroy?.();
                resolve(null);
                return;
            }
            const hint = node("p", "sw-studio__hint", `${t("snippetImportPackage")} · ${count}`);
            const modeHint = node("p", "sw-studio__hint", t("snippetImportPackageHint"));
            const selectMode = node("select", "sw-studio__select");
            selectMode.setAttribute("aria-label", t("snippetImportPackage"));
            for (const [value, label] of [["merge", "snippetImportMerge"], ["fork", "snippetImportFork"], ["overwrite", "snippetImportOverwrite"]]) {
                selectMode.appendChild(new win.Option(t(label), value));
            }
            const actions = node("div", "sw-studio__commands");
            const cancel = node("button", "b3-button b3-button--text", t("snippetClose"));
            cancel.type = "button";
            const confirm = node("button", "b3-button b3-button--cancel", t("snippetImportPackage"));
            confirm.type = "button";
            actions.append(cancel, confirm);
            box.append(hint, modeHint, selectMode, actions);
            const close = (mode) => {
                if (closed) return;
                closed = true;
                cleanup();
                dialog.destroy?.();
                resolve(mode);
            };
            importPlanCancel = () => close(null);
            keydown = (event) => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    close(null);
                    return;
                }
                if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                    event.preventDefault();
                    event.stopPropagation();
                    close(selectMode.value);
                    return;
                }
                if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
                    const buttons = [cancel, confirm].filter((b) => !b.disabled);
                    const idx = buttons.indexOf(doc.activeElement);
                    if (idx >= 0) {
                        event.preventDefault();
                        const nextIdx = (idx + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
                        buttons[nextIdx]?.focus?.({preventScroll: true});
                    }
                }
            };
            doc.addEventListener("keydown", keydown, true);
            cancel.addEventListener("click", () => close(null));
            confirm.addEventListener("click", () => close(selectMode.value));
            cancel.focus?.({preventScroll: true});
        });
    }

    async function applyPlannedImport(incoming, mode, generation, startedRevision) {
        if (disposed || generation !== importGeneration || revision !== startedRevision) return false;
        if (typeof store.restoreSnapshot !== "function") throw new Error("snippet-import-unsupported");
        const current = await readStudioSnapshot();
        if (disposed || generation !== importGeneration || revision !== startedRevision) return false;
        const plan = planSnippetImport(current.snippets, incoming, {mode});
        if (plan.skippedCount > 0 && plan.addedCount === 0 && plan.updatedCount === 0) throw new Error("snippet-invalid");
        if (plan.addedCount === 0 && plan.updatedCount === 0 && plan.skippedCount === 0 && mode !== "overwrite") {
            setStatus(t("snippetPackageImported"), "ready");
            return true;
        }
        const expectedSignature = snippetSnapshotSignature(current);
        busy = true;
        setStatus(t("snippetLoading"), "busy");
        syncFields();
        try {
            const confirmed = await store.restoreSnapshot(expectedSignature, {snippets: plan.list, settings: current.settings});
            if (disposed || generation !== importGeneration) return false;
            applyStudioSnapshot(confirmed, true);
            const changed = plan.addedCount + plan.updatedCount;
            const skipped = plan.skippedCount ? ` · ${t("snippetInvalid")} ${plan.skippedCount}` : "";
            setStatus(`${t("snippetPackageImported")} ${changed}${skipped}`, "ready");
            return true;
        } catch (error) {
            if (!disposed) setStatus(error?.writeLanded ? t("snippetLoading") : errorText(error), "error");
            return false;
        } finally {
            busy = false;
            if (!disposed) syncFields();
        }
    }

    // T-7046：导入代际保护——file.text() 返回后核对导入代际与草稿现场：
    // ①另一轮导入已开始（importGeneration 前移）；②读取期间编辑过草稿或切换过
    // 片段（revision 在 changed/AI 接受/choose 三条路径都自增）。迟到文件诚实
    // 丢弃，不覆盖新草稿、不触发另一轮 choose。
    async function importFile(file) {
        const generation = ++importGeneration;
        const startedRevision = revision;
        try {
            const isJson = /\.json$/i.test(String(file?.name || ""));
            const maxBytes = isJson ? SNIPPET_BACKUP_MAX_BYTES : SNIPPET_CODE_MAX;
            if (Number(file?.size) > maxBytes) throw new Error("size_limit");
            const text = await file.text();
            if (disposed || generation !== importGeneration || revision !== startedRevision) return;
            if (isJson) {
                let parsed;
                try { parsed = JSON.parse(text); } catch (_) { throw new Error("snippet-import-invalid"); }
                const incoming = Array.isArray(parsed) ? parsed
                    : Array.isArray(parsed?.snippets) ? parsed.snippets
                        : parsed && typeof parsed === "object" ? [parsed] : null;
                if (!incoming) throw new Error("snippet-import-invalid");
                const mode = await chooseImportMode(incoming.length);
                if (!mode || disposed || generation !== importGeneration || revision !== startedRevision) return;
                await applyPlannedImport(incoming, mode, generation, startedRevision);
                return;
            }
            const imported = parseSnippetImport(file.name, text);
            choose(imported, null);
            setStatus(imported.varsResolved
                ? `${t("snippetImported")} · ${t("snippetUsercssVars").replace("{n}", String(imported.varsResolved))}`
                : t("snippetImported"), "ready");
        } catch (error) { showErrorStatus(error); }
    }
    async function generate() {
        if (!aiConsentInput.checked || !prompt.value.trim() || disposed) return;
        const generation = ++aiGeneration;
        const startedRevision = revision;
        const captured = {...draft};
        const mode = modeSelect.value;
        const instruction = prompt.value.trim();
        // T-6917（ADR 0083 D3）：迭代模式以上一轮候选为 AI 输入源时，diff 基准也改为
        // 上一轮候选，面板如实标注"本轮改动相对上一轮"，让用户只审本轮引入的变化。
        const iterateFromCandidate = mode === "iterate" && candidate?.mode !== "explain" && candidate?.type === captured.type;
        let selectedContext;
        try {
            selectedContext = selectSnippetAIContext({content: iterateFromCandidate ? candidate.content : captured.content,
                history: aiHistory.slice(-6), includeCode: contextInputs.code.checked,
                includeHistory: mode === "iterate" && contextInputs.history.checked});
            if (mode !== "generate" && !selectedContext.content.trim()) return;
        } catch (error) {
            setAIStatus(t(error.code === "context_too_large" ? "snippetAIContextTooLarge" : "snippetFailed"), false, "error");
            return;
        }
        const sourceContent = selectedContext.content;
        const history = selectedContext.history;
        candidate = null;
        acceptButton.disabled = true;
        acceptButton.hidden = mode === "explain";
        aiButton.disabled = true;
        cancelAIButton.disabled = false;
        aiButton.textContent = t("snippetAISend");
        candidateCopy.disabled = candidateExport.disabled = true;
        cleanupAIThinking(false);
        aiResult.hidden = true;
        aiResultHeader.hidden = false;
        aiEmpty.hidden = true;
        aiResult.value = "";
        aiResultMeta.textContent = "";
        hideAIDiffPanel();
        setAIStatus(t("snippetAIGenerating"), false, "loading");
        const thinkingCtrl = new AbortController();
        aiThinkingController = thinkingCtrl;
        aiThinkingHost.hidden = false;
        activeAiThinkingHandle = mountLvAiThinkingCard(aiThinkingHost, {
            scenario: "general",
            compact: true,
            title: t("snippetAIGenerating"),
            cancelLabel: `⏹ ${t("snippetAICancel")}`,
            signal: thinkingCtrl.signal,
            onCancel: () => {
                if (!cancelAIButton.disabled) cancelAIButton.click();
            },
        });
        aiThinkingHost.scrollIntoView?.({block: "center", inline: "nearest"});
        let firstTokenReceived = false;
        try {
            const result = await ai.generate({type: captured.type, content: sourceContent, instruction, mode, history, signal: thinkingCtrl.signal,
                onToken: (token) => {
                    if (!disposed && generation === aiGeneration) {
                        if (!firstTokenReceived) {
                            firstTokenReceived = true;
                            if (activeAiThinkingHandle) {
                                try { activeAiThinkingHandle.done(); } catch (_) {}
                                activeAiThinkingHandle = null;
                            }
                            aiThinkingHost.hidden = true;
                            aiResult.hidden = false;
                        }
                        aiResult.value += token;
                    }
                },
            });
            if (disposed || generation !== aiGeneration) return;
            if (activeAiThinkingHandle) {
                try { activeAiThinkingHandle.done(); } catch (_) {}
                activeAiThinkingHandle = null;
            }
            aiThinkingHost.hidden = true;
            aiResult.hidden = false;
            candidate = {...result, mode, revision: startedRevision};
            aiResult.value = result.content;
            aiResultMeta.textContent = `${formatBytes(byteLength(result.content))} · ${lineLength(result.content)} ${t("snippetLines")}`;
            aiHistory = [...history, {role: "user", content: instruction}, {role: "assistant", content: result.content}].slice(-8);
            acceptButton.disabled = mode === "explain";
            setAIStatus(t("snippetAIDone"), true);
            // 摘要与 diff 如实展示替换差量；迭代轮以"相对上一轮"为基准。
            renderAIDiff(iterateFromCandidate ? sourceContent : draft.content, iterateFromCandidate);
        } catch (error) {
            if (!disposed && generation === aiGeneration) {
                cleanupAIThinking(!candidate);
                if (error?.code === "unsupported") {
                    error = Object.assign(new Error("ai_endpoint_unsupported"), {code: "ai_endpoint_unsupported"});
                }
                setAIStatus(errorText(error), false, "error");
                aiButton.textContent = t("snippetAIRetry");
            }
        }
        finally {
            if (aiThinkingController === thinkingCtrl) aiThinkingController = null;
            if (!disposed && generation === aiGeneration) {
                if (activeAiThinkingHandle) {
                    try { activeAiThinkingHandle.done(); } catch (_) {}
                    activeAiThinkingHandle = null;
                }
                aiThinkingHost.hidden = true;
                cancelAIButton.disabled = true;
                updateAIActions();
            }
        }
    }
    function saveSnippetGroupStore(next) {
        const normalized = normalizeSnippetGroupStore(next);
        const changed = JSON.stringify(normalized) !== JSON.stringify(snippetGroups);
        if (!changed) return false;
        if (typeof groups?.save !== "function") {
            setStatus(t("snippetUnavailable"), "error");
            return false;
        }
        try {
            groups.save(normalized);
            snippetGroups = normalized;
            return true;
        } catch (error) {
            setStatus(errorText(error), "error");
            return false;
        }
    }
    function reconcileLoadedSnippetGroups() {
        const result = reconcileSnippetGroups(snippetGroups, snippets);
        if (result.changed) saveSnippetGroupStore(result.store);
        return result;
    }
    function promptSnippetGroupName(title, current = "", onConfirm) {
        if (disposed) return;
        groupNameDialog?.destroy?.();
        const opener = doc.activeElement instanceof win.HTMLElement ? doc.activeElement : null;
        const dialog = new Dialog({
            title,
            content: '<div class="sw-studio__leave sw-studio__group-prompt"></div>',
            width: "min(420px, 92vw)",
            destroyCallback: () => {
                if (groupNameDialog === dialog) groupNameDialog = null;
                if (opener && opener.isConnected && typeof opener.focus === "function") {
                    try { opener.focus({preventScroll: true}); } catch (_) { opener.focus(); }
                }
            },
        });
        groupNameDialog = dialog;
        mountPlatformDialogTitleWrap(dialog.element, title, "", "iconCode");
        mountPlatformDialogCloseHint(dialog.element, locale.i18n.platformCloseHint || "to close");
        const box = dialog.element.querySelector(".sw-studio__group-prompt");
        if (!box) { dialog.destroy(); return; }
        const message = node("p", "sw-studio__leave-message", t("snippetGroupNamePrompt"));
        const input = node("input", "b3-text-field sw-studio__input sw-studio__group-prompt-input");
        input.type = "text";
        input.value = current || "";
        input.setAttribute("aria-label", t("snippetGroupNamePrompt"));
        const actions = node("div", "sw-studio__leave-actions");
        const cancelBtn = node("button", "b3-button b3-button--cancel", t("cancel"));
        cancelBtn.type = "button";
        const confirmBtn = node("button", "b3-button b3-button--text", t("confirm") || "确定");
        confirmBtn.type = "button";
        const submit = () => {
            const value = input.value;
            dialog.destroy();
            onConfirm?.(value);
        };
        cancelBtn.addEventListener("click", () => dialog.destroy());
        confirmBtn.addEventListener("click", submit);
        input.addEventListener("keydown", (event) => {
            if (event.isComposing || event.keyCode === 229) return;
            if (event.key === "Enter") {
                event.preventDefault();
                event.stopPropagation();
                submit();
            }
        });
        dialog.element.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                if (event.isComposing || event.keyCode === 229) return;
                event.preventDefault();
                event.stopPropagation();
                dialog.destroy();
            }
        });
        actions.append(cancelBtn, confirmBtn);
        box.append(message, input, actions);
        try {
            input.focus({preventScroll: true});
            input.select?.();
        } catch (_) {
            input.focus?.();
        }
    }
    function createSnippetGroup() {
        promptSnippetGroupName(t("snippetGroupNew"), "", (name) => {
            if (disposed) return;
            const result = addSnippetGroup(snippetGroups, name, {id: createSnippetGroupId(Date.now(), groupIdSeed++)});
            if (!result.changed) {
                setStatus(t("snippetGroupNameInvalid"), "blocked");
                return;
            }
            saveSnippetGroupStore(result.store);
            pickerRefresh?.();
        });
    }
    function editSnippetGroup(group) {
        promptSnippetGroupName(t("snippetGroupRename"), group.name, (name) => {
            if (disposed) return;
            const result = renameSnippetGroup(snippetGroups, group.id, name);
            if (!result.changed) {
                setStatus(t("snippetGroupNameInvalid"), "blocked");
                return;
            }
            saveSnippetGroupStore(result.store);
            pickerRefresh?.();
        });
    }
    function confirmStudioDialog(title, messageText) {
        if (disposed) return Promise.resolve(false);
        return new Promise((resolve) => {
            let settled = false;
            const finish = (accepted) => {
                if (settled) return;
                settled = true;
                overlayDisposables.delete(release);
                resolve(accepted);
            };
            const release = () => {
                finish(false);
                dialog.destroy();
            };
            const opener = doc.activeElement instanceof win.HTMLElement ? doc.activeElement : null;
            const dialog = new Dialog({
                title: title || t("confirm") || "确认",
                content: '<div class="sw-studio__leave sw-studio__confirm-dialog"></div>',
                width: "min(420px, 92vw)",
                destroyCallback: () => {
                    finish(false);
                    if (opener && opener.isConnected && typeof opener.focus === "function") {
                        try { opener.focus({preventScroll: true}); } catch (_) { opener.focus(); }
                    }
                },
            });
            overlayDisposables.add(release);
            mountPlatformDialogTitleWrap(dialog.element, title || t("confirm") || "确认", "", "iconCode");
            mountPlatformDialogCloseHint(dialog.element, locale.i18n.platformCloseHint || "to close");
            const box = dialog.element.querySelector(".sw-studio__confirm-dialog");
            if (!box) { release(); return; }
            const msgEl = node("p", "sw-studio__leave-message", messageText || "");
            const actions = node("div", "sw-studio__leave-actions");
            const cancelBtn = node("button", "b3-button b3-button--cancel", t("cancel"));
            cancelBtn.type = "button";
            const confirmBtn = node("button", "b3-button b3-button--text", t("confirm") || "确定");
            confirmBtn.type = "button";
            cancelBtn.addEventListener("click", () => {
                finish(false);
                dialog.destroy();
            });
            confirmBtn.addEventListener("click", () => {
                finish(true);
                dialog.destroy();
            });
            let studioConfirmScrimDown = false;
            dialog.element.addEventListener("pointerdown", (event) => {
                const target = event.target;
                studioConfirmScrimDown = target === dialog.element || Boolean(target?.classList?.contains?.("b3-dialog__scrim"));
            });
            dialog.element.addEventListener("click", (event) => {
                const target = event.target;
                const upOnScrim = target === dialog.element || Boolean(target?.classList?.contains?.("b3-dialog__scrim"));
                const started = studioConfirmScrimDown;
                studioConfirmScrimDown = false;
                if (started && upOnScrim) {
                    finish(false);
                    dialog.destroy();
                }
            });
            dialog.element.addEventListener("keydown", (event) => {
                if (event.isComposing || event.keyCode === 229) return;
                if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    cancelBtn.click();
                    return;
                }
                if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
                    const buttons = [cancelBtn, confirmBtn].filter((b) => !b.disabled);
                    const idx = buttons.indexOf(doc.activeElement);
                    if (idx >= 0) {
                        event.preventDefault();
                        const nextIdx = (idx + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
                        buttons[nextIdx]?.focus({preventScroll: true});
                    }
                }
            });
            actions.append(cancelBtn, confirmBtn);
            box.append(msgEl, actions);
            try { cancelBtn.focus({preventScroll: true}); } catch (_) { cancelBtn.focus?.(); }
        });
    }
    async function deleteSnippetGroup(group) {
        if (!await confirmStudioDialog(t("snippetGroupDelete"), t("snippetGroupDeleteConfirm"))) return;
        if (disposed) return;
        const result = removeSnippetGroup(snippetGroups, group.id);
        if (!result.changed) return;
        saveSnippetGroupStore(result.store);
        pickerRefresh?.();
    }
    function closePicker() {
        pickerRelease();
        pickerRelease = () => {};
        pickerRefresh = null;
        picker?.remove();
        picker = null;
        // At narrow widths the workbench is a vertical scroller. Restoring
        // focus must not scroll the hidden editor into view underneath the
        // picker that just closed.
        const focusTarget = pickerOpener && pickerOpener.isConnected ? pickerOpener : chooseButton;
        pickerOpener = null;
        focusTarget?.focus({preventScroll: true});
        root.scrollTop = pickerScrollTop.root;
        layout.scrollTop = pickerScrollTop.layout;
    }
    // T-7025 第二阶段：回收站视图——列表（名称/类型/来源/日期/大小）、恢复为新
    // 草稿（过 guardLeave 脏稿守卫，choose(value, null) 落禁用态、不自动启用）、
    // 永久删除/清空二次确认并如实回执（ADR 0100 D5）。Esc/外点仅关闭视图。
    function openRecycleViewer() {
        // T-7177：焦点生命周期——打开入焦首个控件、Tab/Shift+Tab 约束于本层、
        // Esc/外点/关闭/恢复各出口统一走 close() 并回焦触发按钮。
        const doc = root.ownerDocument;
        const opener = doc.activeElement instanceof doc.defaultView.HTMLElement ? doc.activeElement : null;
        const overlay = node("div", "sw-studio__picker sw-studio__recycle");
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-modal", "true");
        overlay.setAttribute("aria-label", t("snippetRecycle"));
        const sheet = node("section", "sw-studio__picker-sheet");
        const head = node("div", "sw-studio__section-bar");
        const list = node("div", "sw-studio__catalog");
        const focusables = () => Array.from(overlay.querySelectorAll("button")).filter((el) => !el.disabled);
        let closed = false;
        let releaseRecycle = () => {};
        const close = () => {
            if (closed) return;
            closed = true;
            popOverlayKeyTarget(overlay);
            overlayDisposables.delete(releaseRecycle);
            doc.removeEventListener("keydown", keydown, true);
            overlay.remove();
            if (opener) opener.focus({preventScroll: true});
        };
        let clearButton = null;
        const renderList = () => {
            const entries = recycle.load().entries || [];
            list.replaceChildren();
            if (clearButton) {
                clearButton.disabled = entries.length === 0;
                if (entries.length === 0) {
                    clearButton.setAttribute("aria-disabled", "true");
                } else {
                    clearButton.removeAttribute("aria-disabled");
                }
            }
            if (!entries.length) list.append(node("p", "sw-studio__hint", t("snippetRecycleEmpty")));
            for (const entry of entries) {
                const row = node("div", "sw-studio__recycle-item");
                row.tabIndex = 0;
                row.dataset.recId = entry.recId;
                const main = node("div", "sw-studio__recycle-main");
                const title = node("div", "sw-studio__recycle-title");
                title.append(
                    node("span", "sw-studio__catalog-kind", entry.type.toUpperCase()),
                    node("strong", "", entry.name),
                    node("span", "sw-studio__tag", t(entry.origin === "delete" ? "snippetRecycleOriginDelete" : entry.origin === "conflict" ? "snippetRecycleOriginConflict" : "snippetRecycleOriginOverwrite")),
                );
                main.append(title, node("span", "sw-studio__hint", `${new Date(entry.createdAt).toLocaleString()} · ${formatBytes(entry.size)}`));
                const actionsBox = node("div", "sw-studio__recycle-actions");
                const restoreButton = action("snippetRecycleRestore", () => {
                    guardLeave(() => {
                        choose({name: entry.name, type: entry.type, content: entry.content}, null);
                        close();
                        setStatus(t("snippetRecycleRestored"), "ready");
                    });
                });
                restoreButton.dataset.action = "restore";
                const purgeButton = action("snippetRecyclePurge", async () => {
                    if (purgeButton.disabled) return;
                    purgeButton.disabled = true;
                    try {
                        const ok = await confirmStudioDialog(t("snippetRecyclePurge"), t("snippetRecyclePurgeConfirm"));
                        if (!ok || closed || disposed) return;
                        recycle.save(purgeRecycleEntry(recycle.load(), entry.recId));
                        setStatus(t("snippetRecycle"), "ready");
                        renderList();
                    } catch (error) {
                        showErrorStatus(error);
                    } finally {
                        if (purgeButton.isConnected) purgeButton.disabled = false;
                    }
                });
                purgeButton.dataset.action = "purge";
                row.addEventListener("keydown", (e) => {
                    if (e.target !== row) return;
                    if (e.key === "Enter" || e.key.toLowerCase() === "r") {
                        e.preventDefault();
                        e.stopPropagation();
                        restoreButton.click();
                        return;
                    }
                    if (e.key === "Delete" || e.key === "Backspace") {
                        e.preventDefault();
                        e.stopPropagation();
                        purgeButton.click();
                        return;
                    }
                    if (e.key === "ArrowRight") {
                        e.preventDefault();
                        restoreButton.focus({preventScroll: true});
                        return;
                    }
                });
                actionsBox.append(restoreButton, purgeButton);
                row.append(main, actionsBox);
                list.appendChild(row);
            }
        };
        clearButton = action("snippetRecycleClear", async () => {
            const currentEntries = recycle.load().entries || [];
            if (!currentEntries.length || clearButton.disabled) return;
            clearButton.disabled = true;
            try {
                const ok = await confirmStudioDialog(t("snippetRecycleClear"), t("snippetRecycleClearConfirm"));
                if (!ok || closed || disposed) return;
                recycle.save(normalizeRecycleStore(null));
                setStatus(t("snippetRecycle"), "ready");
                renderList();
            } catch (error) {
                showErrorStatus(error);
            } finally {
                if (clearButton.isConnected) clearButton.disabled = false;
            }
        });
        clearButton.dataset.action = "clear";
        head.append(node("strong", "", t("snippetRecycle")), clearButton, action("snippetClose", () => close()));
        sheet.append(head, list);
        overlay.appendChild(sheet);
        root.appendChild(overlay);
        renderList();
        const keydown = (event) => {
            if (!isTopOverlayKeyTarget(overlay)) return;
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                close();
                return;
            }
            // T-7482 快捷清空回收站：Ctrl/Cmd+Shift+Delete 或 Alt+C
            if (((event.ctrlKey || event.metaKey) && event.shiftKey && (event.key === "Delete" || event.key === "Backspace")) || (event.altKey && String(event.key).toLowerCase() === "c")) {
                if (clearButton && !clearButton.disabled) {
                    event.preventDefault();
                    event.stopPropagation();
                    clearButton.click();
                    return;
                }
            }
            // T-7418 / T-7482 回收站列表项上下方向键与 Home/End 全键盘流式焦点移动
            if (["ArrowDown", "ArrowUp"].includes(event.key) && list.contains(doc.activeElement)) {
                const listButtons = Array.from(list.querySelectorAll(".sw-studio__recycle-item, button:not(:disabled)"));
                const idx = listButtons.indexOf(doc.activeElement);
                if (idx >= 0) {
                    event.preventDefault();
                    const nextIdx = (idx + (event.key === "ArrowDown" ? 1 : -1) + listButtons.length) % listButtons.length;
                    listButtons[nextIdx]?.focus({preventScroll: true});
                    listButtons[nextIdx]?.scrollIntoView?.({block: "nearest"});
                    return;
                }
            }
            if (["Home", "End"].includes(event.key) && list.contains(doc.activeElement)) {
                const listButtons = Array.from(list.querySelectorAll(".sw-studio__recycle-item, button:not(:disabled)"));
                if (listButtons.length > 0) {
                    event.preventDefault();
                    const target = event.key === "Home" ? listButtons[0] : listButtons[listButtons.length - 1];
                    target?.focus({preventScroll: true});
                    target?.scrollIntoView?.({block: "nearest"});
                    return;
                }
            }
            if (event.key !== "Tab") return;
            const focusList = focusables();
            if (!focusList.length) { event.preventDefault(); return; }
            const firstEl = focusList[0];
            const lastEl = focusList[focusList.length - 1];
            if (doc.activeElement === firstEl && event.shiftKey) {
                event.preventDefault();
                lastEl.focus({preventScroll: true});
            } else if (doc.activeElement === lastEl && !event.shiftKey) {
                event.preventDefault();
                firstEl.focus({preventScroll: true});
            } else if (!overlay.contains(doc.activeElement)) {
                event.preventDefault();
                firstEl.focus({preventScroll: true});
            }
        };
        pushOverlayKeyTarget(overlay);
        doc.addEventListener("keydown", keydown, true);
        releaseRecycle = () => {
            if (closed) return;
            closed = true;
            popOverlayKeyTarget(overlay);
            overlayDisposables.delete(releaseRecycle);
            doc.removeEventListener("keydown", keydown, true);
            overlay.remove();
        };
        overlayDisposables.add(releaseRecycle);
        let recycleOverlayPointerActive = false;
        let recycleOverlayPointerDown = false;
        overlay.addEventListener("pointerdown", (event) => {
            recycleOverlayPointerActive = true;
            recycleOverlayPointerDown = event.target === overlay;
        }, true);
        overlay.addEventListener("click", (event) => {
            const allow = !recycleOverlayPointerActive || recycleOverlayPointerDown;
            recycleOverlayPointerActive = false;
            recycleOverlayPointerDown = false;
            if (allow && event.target === overlay) close();
        });
        const firstFocusable = focusables()[0];
        if (firstFocusable) firstFocusable.focus({preventScroll: true});
    }
    function openPicker(browse = false) {
        if (picker || busy) return;
        pickerScrollTop = {root: root.scrollTop, layout: layout.scrollTop};
        const active = doc.activeElement;
        pickerOpener = active instanceof win.HTMLElement && active !== doc.body
            ? active
            : (browse ? snippetStoreButton : chooseButton);
        picker = node("div", "sw-studio__picker");
        picker.setAttribute("role", "dialog");
        picker.setAttribute("aria-modal", "true");
        picker.setAttribute("aria-label", t("snippetChoose"));
        const sheet = node("section", "sw-studio__picker-sheet" + (browse ? " sw-studio__picker-sheet--store" : ""));
        const head = node("div", "sw-studio__section-bar");
        let storeSelection = null;
        const storePane = node("section", "sw-studio__store-preview");
        const storeInfo = node("p", "sw-studio__hint", t("snippetStoreCommunity"));
        const storeDelta = node("p", "sw-studio__hint sw-studio__store-delta");
        const storeCode = node("pre", "sw-studio__store-code");
        const storeCanvas = node("div", "sw-studio__store-canvas");
        const storePreview = browse ? createSnippetPreview(storeCanvas, {title: t("snippetPreview"), labels: previewLabels(t)}) : null;
        const findInstalledMatch = (item) => {
            if (!item) return null;
            if (item.source === "native" && item.id) return snippets.find((s) => s.id === item.id) || null;
            return snippets.find((s) => s.name === item.name && s.type === item.type) || null;
        };
        const storeInstallBtn = node("button", "sw-studio__button is-primary sw-studio__store-install", "⚡ 一键安装并启用");
        storeInstallBtn.type = "button";
        storeInstallBtn.disabled = true;
        const syncStoreInstallBtn = () => {
            if (!storeSelection) {
                storeInstallBtn.disabled = true;
                storeInstallBtn.textContent = "⚡ 一键安装并启用";
                return;
            }
            const installed = findInstalledMatch(storeSelection);
            storeInstallBtn.disabled = busy || loading || loadFailed;
            if (installed) {
                storeInstallBtn.textContent = installed.enabled ? "✓ 已在思源启用（点击停用）" : "⚡ 已安装（点击启用）";
            } else {
                storeInstallBtn.textContent = "⚡ 一键安装并启用";
            }
        };
        storeInstallBtn.addEventListener("click", async () => {
            if (!storeSelection || busy || loading || loadFailed || disposed) return;
            if (dirty()) {
                setStatus(t("snippetSaveFirst"), "blocked");
                return;
            }
            const installed = findInstalledMatch(storeSelection);
            if (installed) {
                await toggleCatalogItem({...installed, source: "native"});
                syncStoreInstallBtn();
                return;
            }
            if (storeSelection.type === "js" && !await confirmStudioDialog(t("snippetEnable"), t("snippetConfirmJS"))) return;
            if (disposed) return;
            storeInstallBtn.disabled = true;
            try {
                const candidateDraft = {
                    id: "",
                    name: storeSelection.name,
                    type: storeSelection.type || "css",
                    content: storeSelection.content,
                    enabled: true,
                    disabledInPublish: false,
                };
                const next = await store.mutate(null, "save", candidateDraft);
                if (disposed) return;
                if (!Array.isArray(next)) throw new Error("snippet-invalid-response");
                snippets = next;
                refreshSnapshotSig();
                renderLibrary();
                pickerRefresh?.();
                syncStoreInstallBtn();
                setStatus(t("snippetEnabled"), "ready");
            } catch (error) {
                showErrorStatus(error);
            } finally {
                if (!disposed) syncStoreInstallBtn();
            }
        });
        const storeDraft = action("snippetStoreDraft", () => {
            if (!storeSelection) return;
            guardLeave(() => {
                choose({...storeSelection, enabled: false}, null);
                closePicker();
            });
        }, "is-secondary");
        storeDraft.disabled = true;
        const storeCopyBtn = node("button", "sw-studio__button is-quiet sw-studio__store-copy", "📋 复制代码");
        storeCopyBtn.type = "button";
        storeCopyBtn.disabled = true;
        storeCopyBtn.addEventListener("click", () => {
            if (!storeSelection?.content) return;
            copyText(storeSelection.content);
            storeCopyBtn.textContent = "✓ 已复制";
            setTimeout(() => {
                if (!disposed) storeCopyBtn.textContent = "📋 复制代码";
            }, 1800);
        });
        const storeHead = node("div", "sw-studio__store-head");
        if (browse) {
            const storeBackBtn = node("button", "sw-studio__button is-quiet sw-studio__store-back", "← 返回列表");
            storeBackBtn.type = "button";
            storeBackBtn.addEventListener("click", () => {
                delete picker.dataset.detailOpen;
                const activeItem = list.querySelector(".sw-studio__catalog-item.is-store-selected, .sw-studio__catalog-item");
                activeItem?.focus?.({preventScroll: true});
            });
            storeHead.appendChild(storeBackBtn);
        }
        storeHead.append(storeInfo);
        if (browse) storeDelta.hidden = true;
        const storeActions = node("div", "sw-studio__store-actions");
        storeActions.append(storeInstallBtn, storeDraft, storeCopyBtn);
        const storeCodeBar = node("div", "sw-studio__store-code-bar");
        const storeCodeTitle = node("span", "sw-studio__store-code-title", "💻 CSS 样式代码");
        storeCodeBar.append(storeCodeTitle);
        storePane.append(storeHead, storeActions, storeDelta, storeCanvas, storeCodeBar, storeCode);
        function previewStoreEntry(item) {
            storeSelection = item;
            storeCodeTitle.textContent = item.type === "js" ? "⚡ JavaScript 脚本代码" : "💻 CSS 样式代码";
            const authorTag = item.author ? ` · 👤 ${item.author}` : "";
            const isCommunity = Boolean(item.isCommunity || (item.author && item.author.includes("链滴")));
            if (isCommunity) {
                storeInfo.textContent = `🔥 链滴社区精选 · ${item.name}${authorTag}`;
            } else if (item.source === "builtin") {
                storeInfo.textContent = `${item.name} · ${t("snippetStoreBuiltinInfo")}${authorTag}`;
            } else {
                storeInfo.textContent = `${item.name} · ${t("snippetStoreNativeInfo")}${authorTag}`;
            }
            let linkEl = storePane.querySelector(".sw-studio__store-source-link");
            if (!linkEl) {
                linkEl = node("a", "sw-studio__store-source-link");
                linkEl.target = "_blank";
                linkEl.rel = "noopener noreferrer";
                storeHead.appendChild(linkEl);
            }
            if (item.sourceUrl) {
                linkEl.hidden = false;
                linkEl.href = item.sourceUrl;
                linkEl.className = "sw-studio__store-source-link" + (isCommunity ? " sw-studio__store-source-link--liandi" : "");
                linkEl.textContent = isCommunity ? "🌐 链滴社区原帖与讨论 · ld246.com ↗" : `🔗 来源：${item.author || "社区"} (${item.sourceUrl})`;
                linkEl.title = item.sourceUrl;
            } else {
                linkEl.hidden = true;
            }
            const diff = buildSnippetDiff(draft.content, item.content);
            const summary = summarizeDiff(draft.content, item.content, diff);
            storeDelta.textContent = t("snippetDiffSummary").replace("{hunks}", String(summary.hunks))
                .replace("{added}", String(summary.added)).replace("{removed}", String(summary.removed))
                + (diff.degraded ? " · " + t("snippetDiffDegraded") : "");
            storeCode.textContent = item.content;
            storeDraft.disabled = false;
            storeCopyBtn.disabled = false;
            syncStoreInstallBtn();
            storePreview.render({type: item.type, content: item.content, category: item.category, name: item.name,
                dark: doc.documentElement.dataset.themeMode === "dark", scene: previewScene, width: previewWidth, targetOnly: true});
            list?.querySelectorAll(".sw-studio__catalog-item").forEach((btn) => {
                const match = (item.source === "native" && btn.dataset.snippetId === item.id)
                    || (item.source === "builtin" && btn.dataset.builtinId === item.id);
                btn.classList.toggle("is-store-selected", Boolean(match));
            });
        }
        const openSubmitGuide = () => {
            const overlay = node("div", "sw-studio__dialog-overlay");
            const box = node("div", "sw-studio__dialog sw-studio__leave");
            const head = node("h3", "sw-studio__section-title", t("snippetSubmitTitle"));
            const desc = node("p", "sw-studio__leave-message", t("snippetSubmitGuide"));
            const actions = node("div", "sw-studio__leave-actions");
            const copyJsonBtn = node("button", "b3-button b3-button--text", t("snippetCopy"));
            copyJsonBtn.addEventListener("click", () => {
                const targetSnippet = storeSelection || draft;
                const payload = JSON.stringify({
                    name: targetSnippet.name || "My Snippet",
                    type: targetSnippet.type || "css",
                    content: targetSnippet.content || "",
                }, null, 2);
                copyText(payload);
                copyJsonBtn.textContent = "✓ 已复制配置 JSON";
                setTimeout(() => { copyJsonBtn.textContent = t("snippetCopy"); }, 2000);
            });
            const openLianDiBtn = node("button", "b3-button b3-button--outline", "🌐 前往链滴社区发帖");
            openLianDiBtn.addEventListener("click", () => {
                win.open("https://ld246.com/", "_blank", "noopener,noreferrer");
            });
            const releaseGuide = () => {
                popOverlayKeyTarget(overlay);
                doc.removeEventListener("keydown", docGuideEsc, true);
                overlayDisposables.delete(releaseGuide);
                overlay.remove();
            };
            const docGuideEsc = (e) => {
                if (isTopOverlayKeyTarget(overlay) && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); releaseGuide(); }
            };
            const closeBtn = node("button", "b3-button b3-button--cancel", t("cancel"));
            closeBtn.addEventListener("click", () => releaseGuide());
            actions.append(copyJsonBtn, openLianDiBtn, closeBtn);
            box.append(head, desc, actions);
            overlay.appendChild(box);
            let guideOverlayPointerDown = false;
            overlay.addEventListener("pointerdown", (event) => {
                guideOverlayPointerDown = event.target === overlay;
            });
            overlay.addEventListener("click", (event) => {
                const upOnOverlay = event.target === overlay;
                const startedOnOverlay = guideOverlayPointerDown;
                guideOverlayPointerDown = false;
                if (startedOnOverlay && upOnOverlay) releaseGuide();
            });
            overlay.addEventListener("keydown", (event) => {
                if (!isTopOverlayKeyTarget(overlay)) return;
                if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    popOverlayKeyTarget(overlay);
                    doc.removeEventListener("keydown", docGuideEsc, true);
                    overlay.remove();
                    overlayDisposables.delete(releaseGuide);
                    return;
                }
                if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
                    const buttons = [copyJsonBtn, openLianDiBtn, closeBtn].filter((b) => !b.disabled);
                    const idx = buttons.indexOf(doc.activeElement);
                    if (idx >= 0) {
                        event.preventDefault();
                        const nextIdx = (idx + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
                        buttons[nextIdx]?.focus({preventScroll: true});
                    }
                }
            });
            pushOverlayKeyTarget(overlay);
            doc.addEventListener("keydown", docGuideEsc, true);
            overlayDisposables.add(releaseGuide);
            doc.body.appendChild(overlay);
            closeBtn.focus({preventScroll: true});
        };
        // T-7025 第二阶段：目录浮层头部提供回收站入口
        head.append(
            node("strong", "", t(browse ? "snippetStore" : "snippetChoose")),
            ...(browse ? [action("snippetSubmit", openSubmitGuide)] : []),
            action("snippetRecycle", () => openRecycleViewer()),
            action("snippetClose", closePicker),
        );
        const recentItems = (session.recentIds || []).map((id) => snippets.find((item) => item.id === id)).filter(Boolean);
        const recent = node("div", "sw-studio__recent");
        if (recentItems.length) {
            recent.append(node("strong", "sw-studio__recent-label", t("snippetRecent")));
            for (const item of recentItems) {
                const button = action("snippetSelect", () => {
                    if (browse) { previewStoreEntry({...item, source: "native"}); return; }
                    guardLeave(() => { choose(item, item); closePicker(); });
                });
                button.className = "sw-studio__recent-item";
                button.textContent = item.name;
                button.title = item.name;
                button.setAttribute("aria-pressed", String(item.id === baseline?.id));
                recent.append(button);
            }
        }
        const groupToolbar = node("div", "sw-studio__group-toolbar");
        groupToolbar.hidden = browse;
        const groupToolbarTitle = node("strong", "sw-studio__group-toolbar-title", t("snippetGroupView"));
        const groupView = select("snippetGroupView", [["tree", "snippetGroupTree"], ["flat", "snippetGroupFlat"]]);
        groupView.value = snippetGroups.view;
        const groupNew = action("snippetGroupNew", createSnippetGroup, "is-secondary");
        groupToolbar.append(groupToolbarTitle, groupView, groupNew);
        const filters = node("div", "sw-studio__filters");
        const query = node("input", "sw-studio__input");
        query.placeholder = t("snippetSearch");
        query.setAttribute("aria-label", t("snippetSearch"));
        let queryComposing = false;
        let committedQuery = "";
        let justCommittedQuery = null;
        const source = select("snippetSource", [["", "snippetAllSources"], ["builtin", "snippetBuiltins"], ["native", "snippetMine"]]);
        const language = select("snippetType", [["", "snippetAllTypes"], ["css", "snippetCSS"], ["js", "snippetJS"]]);
        const category = select("snippetCategory", [["", "snippetAllCategories"], ["community", "snippetCategoryCommunity"], ["featured", "snippetCategoryFeatured"], ["typography", "snippetCategoryTypography"], ["table", "snippetCategoryTable"], ["focus", "snippetCategoryFocus"], ["code", "snippetCategoryCode"], ["font", "snippetCategoryFont"], ["quote", "snippetCategoryQuote"], ["image", "snippetCategoryImage"], ["heading", "snippetCategoryHeading"], ["list", "snippetCategoryList"], ["divider", "snippetCategoryDivider"], ["tag", "snippetCategoryTag"], ["theme", "snippetCategoryTheme"], ["layout", "snippetCategoryLayout"], ["custom", "snippetCategoryCustom"]]);
        const categoryLabelMap = new Map(Array.from(category.options).map((opt) => [opt.value, opt.textContent]));
        const catalogSort = select("snippetCatalogSort", [["native", "snippetCatalogNativeOrder"], ["name", "snippetName"], ["modified", "snippetCatalogModified"]]);
        filters.append(query, source, language, category, catalogSort);
        if (browse) {
            category.hidden = true;
            catalogSort.hidden = true;
        }
        const categoryPillsBar = node("div", "sw-studio__category-pills");
        categoryPillsBar.setAttribute("role", "group");
        categoryPillsBar.setAttribute("aria-label", t("snippetCategory"));
        const categoryPillMap = new Map();
        for (const [val, labelText] of categoryLabelMap.entries()) {
            if (!browse && (val === "featured" || val === "community")) continue;
            const displayLabel = val === "community" ? "🔥 链滴社区" : val === "featured" ? "💎 精选精品" : labelText;
            const pill = node("button", "sw-studio__category-pill" + (val === category.value ? " is-active" : ""), displayLabel);
            pill.type = "button";
            pill.dataset.categoryValue = val;
            pill.setAttribute("aria-pressed", String(val === category.value));
            pill.addEventListener("click", () => {
                category.value = val;
                limit = 60;
                render();
            });
            categoryPillMap.set(val, pill);
            categoryPillsBar.appendChild(pill);
        }
        const syncCategoryPills = (allPool) => {
            const counts = new Map();
            let featuredCount = 0;
            let communityCount = 0;
            for (const item of allPool) {
                if (item.isCommunity) communityCount += 1;
                if (item.featured) featuredCount += 1;
                const cat = item.category || "custom";
                counts.set(cat, (counts.get(cat) || 0) + 1);
            }
            categoryPillMap.forEach((pill, val) => {
                const count = val === "" ? allPool.length
                    : val === "community" ? communityCount
                    : val === "featured" ? featuredCount
                    : (counts.get(val) || 0);
                const active = category.value === val;
                pill.classList.toggle("is-active", active);
                pill.setAttribute("aria-pressed", String(active));
                const label = val === "community" ? "🔥 链滴社区" : val === "featured" ? "💎 精选精品" : (categoryLabelMap.get(val) || val);
                pill.textContent = `${label} · ${count}`;
                pill.hidden = val !== "" && count === 0;
            });
        };
        const list = node("div", "sw-studio__catalog");
        const more = action("snippetMore", () => { limit += 60; render(); });
        let limit = 60;
        // T-7229：目录中的原生片段提供与 TCOTC/snippets 一致的就地启停。
        // 选择与启停拆成两个并列控件，避免把 toggle 嵌套在选择按钮里；写入仍复用
        // 原生 whole-list mutation / 回读确认链路，失败时保留真实错误回执。
        const catalogToggleBusy = new Set();
        const toggleCatalogItem = async (item) => {
            if (item?.source !== "native" || !item.id || busy || loading || loadFailed || disposed) return;
            if (dirty()) {
                setStatus(t("snippetSaveFirst"), "blocked");
                return;
            }
            if (catalogToggleBusy.has(item.id)) return;
            const latest = snippets.find((entry) => entry.id === item.id);
            if (!latest) {
                setStatus(t("snippetUnavailable"), "blocked");
                return;
            }
            if (latest.type === "js" && !latest.enabled && !await confirmStudioDialog(t("snippetEnable"), t("snippetConfirmJS"))) return;
            if (disposed) return;
            catalogToggleBusy.add(item.id);
            render();
            try {
                const next = await store.mutate(latest, "toggle", {...latest, enabled: !latest.enabled});
                if (disposed) return;
                if (!Array.isArray(next)) throw new Error("snippet-invalid-response");
                snippets = next;
                refreshSnapshotSig();
                const saved = next.find((entry) => entry.id === latest.id);
                if (!saved) {
                    setStatus(t("snippetUnavailable"), "error");
                    return;
                }
                if (baseline?.id === latest.id && saved) {
                    baseline = {...saved};
                    draft = {...draft, enabled: saved.enabled};
                    syncFields();
                }
                setStatus(saved?.enabled ? t("snippetEnabled") : t("snippetDisabled"), "ready");
            } catch (error) {
                showErrorStatus(error);
            } finally {
                catalogToggleBusy.delete(item.id);
                if (!disposed) pickerRefresh?.();
            }
        };
        const attachDropTarget = (target, groupId) => {
            target.addEventListener("dragover", (event) => {
                if (!event.dataTransfer) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                target.classList.add("is-drag-over");
            });
            target.addEventListener("dragleave", (event) => {
                if (!event.relatedTarget || !target.contains(event.relatedTarget)) target.classList.remove("is-drag-over");
            });
            target.addEventListener("drop", (event) => {
                event.preventDefault();
                target.classList.remove("is-drag-over");
                const snippetId = event.dataTransfer?.getData("text/plain") || "";
                if (!snippetId || !snippets.some((item) => item.id === snippetId)) return;
                const result = moveSnippetToGroup(snippetGroups, snippetId, groupId);
                if (!result.changed) return;
                saveSnippetGroupStore(result.store);
                setStatus(t("snippetGroupDropHint"), "ready");
                render();
            });
        };
        const renderCatalogItem = (item, groupId = "", groupName = "") => {
            const isCurrent = item.source === "native"
                ? item.id === baseline?.id
                : !baseline && item.type === draft.type && item.name === draft.name && item.content === draft.content;
            const wrapper = node("div", "sw-studio__catalog-item-wrap");
            const button = action("snippetSelect", () => {
                if (browse) { picker.dataset.detailOpen = "true"; previewStoreEntry(item); return; }
                guardLeave(() => {
                    choose(item, item.source === "native" ? snippets.find((entry) => entry.id === item.id) : null);
                    closePicker();
                });
            });
            button.className = "sw-studio__catalog-item";
            button.dataset.snippetId = item.source === "native" ? item.id : "";
            button.dataset.builtinId = item.source === "builtin" ? item.id : "";
            button.dataset.groupId = groupId;
            button.draggable = item.source === "native";
            button.disabled = item.source === "native" && catalogToggleBusy.has(item.id);
            button.setAttribute("aria-pressed", String(isCurrent));
            button.setAttribute("aria-label", `${item.name} · ${item.type.toUpperCase()}`);
            if (isCurrent) button.classList.add("is-current");
            if (browse) {
                button.addEventListener("focus", () => {
                    if (storeSelection?.id !== item.id) previewStoreEntry(item);
                });
            }
            if (browse && storeSelection && ((item.source === "native" && item.id === storeSelection.id) || (item.source === "builtin" && item.id === storeSelection.id))) {
                button.classList.add("is-store-selected");
            }
            const catLabel = item.category && categoryLabelMap.get(item.category);
            const installedMatch = item.source === "builtin" ? findInstalledMatch(item) : null;
            const statusText = item.source === "builtin"
                ? (installedMatch ? (installedMatch.enabled ? `✓ ${t("snippetEnabled")}` : t("snippetDisabled")) : (browse ? "+ 未安装" : t("snippetBuiltins")))
                : (item.enabled ? t("snippetEnabled") : t("snippetDisabled"));
            const hintText = item.description || (item.source === "native" ? "" : t("snippetDescription"));
            const parts = [
                node("span", "sw-studio__catalog-kind", item.type.toUpperCase()),
                node("strong", "", item.name),
            ];
            if (hintText) parts.push(node("span", "sw-studio__hint", hintText));
            if (groupName) parts.push(node("span", "sw-studio__group-item-label", groupName));
            if (item.author) {
                const isLianDi = Boolean(item.isCommunity || item.author.includes("链滴"));
                parts.push(node("span", "sw-studio__author" + (isLianDi ? " sw-studio__author--liandi" : ""), "👤 " + item.author));
            }
            if (item.pinned) parts.push(node("span", "sw-studio__tag", t("snippetPinned")));
            if (item.alias || item.summary || item.tags?.length) parts.push(node("span", "sw-studio__hint", [item.alias, item.summary, ...(item.tags || [])].filter(Boolean).join(" · ")));
            const metaTags = node("div", "sw-studio__catalog-tags");
            if (catLabel) metaTags.appendChild(node("span", "sw-studio__tag sw-studio__tag--category", catLabel));
            metaTags.appendChild(node("span", "sw-studio__tag" + (installedMatch?.enabled || (item.source === "native" && item.enabled) ? " is-enabled" : ""), statusText));
            parts.push(metaTags);
            button.replaceChildren(...parts);
            if (item.source === "native") {
                button.addEventListener("dragstart", (event) => {
                    event.dataTransfer?.setData("text/plain", item.id);
                    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
                    button.classList.add("is-dragging");
                });
                button.addEventListener("dragend", () => button.classList.remove("is-dragging"));
                if (!browse) {
                    const toggle = action(item.enabled ? "snippetDisable" : "snippetEnable", (event) => {
                        event.stopPropagation();
                        void toggleCatalogItem(item);
                    }, "is-quiet");
                    toggle.className = "sw-studio__catalog-toggle";
                    toggle.dataset.snippetToggleId = item.id;
                    toggle.setAttribute("aria-pressed", String(item.enabled === true));
                    toggle.setAttribute("aria-label", `${t(item.enabled ? "snippetDisable" : "snippetEnable")}: ${item.name}`);
                    toggle.title = t(item.enabled ? "snippetDisable" : "snippetEnable");
                    toggle.disabled = catalogToggleBusy.has(item.id) || busy || loading || loadFailed;
                    wrapper.append(button, toggle);
                } else wrapper.appendChild(button);
                return wrapper;
            }
            wrapper.appendChild(button);
            return wrapper;
        };
        const appendGroup = (group, entries, index) => {
            const section = node("section", "sw-studio__group");
            section.dataset.groupId = group.id;
            const header = node("div", "sw-studio__group-header");
            header.setAttribute("aria-expanded", String(!group.collapsed));
            const itemsId = `sw-studio-group-items-${index}`;
            const toggle = node("button", "sw-studio__group-toggle", `${group.name} (${entries.length})`);
            toggle.type = "button";
            toggle.setAttribute("aria-expanded", String(!group.collapsed));
            toggle.setAttribute("aria-controls", itemsId);
            toggle.addEventListener("click", () => {
                const result = setSnippetGroupCollapsed(snippetGroups, group.id, !group.collapsed);
                if (!result.changed) return;
                saveSnippetGroupStore(result.store);
                render();
            });
            const controls = node("div", "sw-studio__group-actions");
            const rename = action("snippetGroupRename", () => editSnippetGroup(group), "is-quiet");
            rename.setAttribute("aria-label", `${t("snippetGroupRename")}: ${group.name}`);
            const remove = action("snippetGroupDelete", () => deleteSnippetGroup(group), "is-quiet is-danger");
            remove.setAttribute("aria-label", `${t("snippetGroupDelete")}: ${group.name}`);
            controls.append(rename, remove);
            header.append(toggle, controls);
            const items = node("div", "sw-studio__group-items");
            items.id = itemsId;
            items.hidden = group.collapsed;
            for (const item of entries) items.appendChild(renderCatalogItem(item, group.id, group.name));
            if (!entries.length) items.appendChild(node("p", "sw-studio__hint sw-studio__group-empty", t("snippetGroupDropHint")));
            attachDropTarget(header, group.id);
            attachDropTarget(items, group.id);
            section.append(header, items);
            list.appendChild(section);
        };
        const appendUngrouped = (entries) => {
            const section = node("section", "sw-studio__group sw-studio__group--ungrouped");
            const header = node("div", "sw-studio__group-header");
            header.setAttribute("aria-expanded", "true");
            header.append(node("strong", "sw-studio__group-toggle-label", `${t("snippetGroupUngrouped")} (${entries.length})`));
            const items = node("div", "sw-studio__group-items sw-studio__group-items--ungrouped");
            for (const item of entries) items.appendChild(renderCatalogItem(item));
            if (!entries.length) items.appendChild(node("p", "sw-studio__hint sw-studio__group-empty", t("snippetGroupDropHint")));
            attachDropTarget(header, null);
            attachDropTarget(items, null);
            section.append(header, items);
            list.appendChild(section);
        };
        const FEATURED_PRESET_IDS = new Set([
            "swss-builtin-neonglow", "swss-builtin-frostedglass", "swss-builtin-mathblock",
            "swss-builtin-quote-gold", "swss-builtin-wavy-underline", "swss-builtin-dropcap",
            "swss-builtin-gradient-bar", "swss-builtin-highlighter", "swss-builtin-multicolumn",
            "swss-builtin-calloutgradient", "swss-builtin-embedglow", "swss-builtin-mediarounded",
            "swss-builtin-embedshadow", "swss-builtin-taskprogress", "swss-builtin-taggradient",
        ]);
        const render = () => {
            const community = COMMUNITY_SNIPPETS.map((item) => ({...item, featured: true, isCommunity: true}));
            const builtin = [
                ...community,
                ...BUILTIN_SNIPPETS.map((item) => ({
                    ...item,
                    featured: FEATURED_PRESET_IDS.has(item.id),
                    name: t(item.nameKey),
                    description: t(item.descriptionKey),
                })),
            ];
            const native = projectSnippetMetadata(snippetGroups, snippets).map((item) => ({...item, source: "native", category: "custom"}));
            const allPool = filterSnippetCatalog([...builtin, ...native], {query: committedQuery, type: language.value, category: "", source: source.value, sort: catalogSort.value});
            syncCategoryPills(allPool);
            let found;
            if (category.value === "community") {
                found = filterSnippetCatalog([...builtin, ...native].filter((i) => i.isCommunity), {query: committedQuery, type: language.value, category: "", source: source.value, sort: catalogSort.value});
            } else if (category.value === "featured") {
                found = filterSnippetCatalog([...builtin, ...native].filter((i) => i.featured), {query: committedQuery, type: language.value, category: "", source: source.value, sort: catalogSort.value});
            } else {
                found = filterSnippetCatalog([...builtin, ...native], {query: committedQuery, type: language.value, category: category.value, source: source.value, sort: catalogSort.value});
            }
            if (browse) {
                if (!category.value && catalogSort.value === "native") {
                    found.sort((a, b) => {
                        const rankA = a.isCommunity ? 0 : a.featured ? 1 : a.source === "native" ? 2 : 3;
                        const rankB = b.isCommunity ? 0 : b.featured ? 1 : b.source === "native" ? 2 : 3;
                        return rankA - rankB;
                    });
                }
            }
            list.replaceChildren();
            if (!found.length) {
                if (browse) {
                    const emptyWrap = node("div", "sw-studio__store-empty");
                    const emptyIcon = node("div", "sw-studio__store-empty-icon", "✨");
                    const emptyTitle = node("strong", "sw-studio__store-empty-title", t("snippetNoResults"));
                    const emptyDesc = node("p", "sw-studio__hint", "未找到符合条件的代码片段，可更换关键词或切换上方「🔥 链滴社区」与「全部」分类。");
                    emptyWrap.append(emptyIcon, emptyTitle, emptyDesc);
                    list.append(emptyWrap);
                } else {
                    list.append(node("p", "sw-studio__hint", t("snippetNoResults")));
                }
            } else {
                const projection = reconcileLoadedSnippetGroups();
                groupView.value = snippetGroups.view;
                const foundById = new Map(found.filter((item) => item.source === "native").map((item) => [item.id, item]));
                const groupEntries = projection.groups.map((group) => ({group, entries: found.filter((item) => item.source === "native" && group.items.some((entry) => entry.id === item.id))}));
                const ungrouped = [
                    ...projection.ungrouped.map((item) => foundById.get(item.id)).filter(Boolean),
                    ...found.filter((item) => item.source !== "native"),
                ];
                const visibleEntries = (items) => items.slice(0, limit);
                if (!browse && snippetGroups.view === "tree") {
                    groupEntries.forEach(({group, entries}, index) => appendGroup(group, visibleEntries(entries), index));
                    appendUngrouped(visibleEntries(ungrouped));
                } else if (browse) {
                    for (const item of found.slice(0, limit)) {
                        list.appendChild(renderCatalogItem(item, "", ""));
                    }
                } else {
                    const flat = [];
                    groupEntries.forEach(({group, entries}) => entries.forEach((item) => flat.push({item, group})));
                    ungrouped.forEach((item) => flat.push({item, group: null}));
                    const rank = new Map(found.map((item, index) => [item, index]));
                    flat.sort((first, second) => rank.get(first.item) - rank.get(second.item));
                    for (const entry of flat.slice(0, limit)) list.appendChild(renderCatalogItem(entry.item, entry.group?.id || "", entry.group?.name || ""));
                }
            }
            more.hidden = found.length <= limit;
            if (browse && !storeSelection && found.length > 0) {
                previewStoreEntry(found.find((entry) => entry.source === "builtin") || found[0]);
            }
        };
        pickerRefresh = render;
        groupView.addEventListener("change", () => {
            const result = setSnippetGroupView(snippetGroups, groupView.value);
            if (!result.changed) return;
            saveSnippetGroupStore(result.store);
            render();
        });
        query.addEventListener("focus", () => {
            if (query.value) query.select();
        });
        query.addEventListener("compositionstart", () => {
            queryComposing = true;
            justCommittedQuery = null;
        });
        query.addEventListener("keydown", (event) => {
            if (queryComposing || event.isComposing || event.keyCode === 229) {
                event.stopPropagation();
                return;
            }
            if (event.key === "Escape") {
                if (query.value) {
                    event.preventDefault();
                    event.stopPropagation();
                    query.value = "";
                    committedQuery = "";
                    limit = 40;
                    render();
                } else {
                    closePicker();
                }
                return;
            }
            if (event.key === "ArrowDown" || event.key === "Enter") {
                const firstBtn = list.querySelector("button:not(:disabled)");
                if (firstBtn) {
                    event.preventDefault();
                    firstBtn.focus({preventScroll: true});
                    return;
                }
            }
        });
        query.addEventListener("compositionend", () => {
            queryComposing = false;
            committedQuery = query.value;
            justCommittedQuery = query.value;
            limit = 40;
            render();
        });
        let catalogQueryTimer = null;
        query.addEventListener("input", (event) => {
            if (queryComposing || event.isComposing) return;
            const alreadyCommitted = justCommittedQuery !== null && justCommittedQuery === query.value;
            justCommittedQuery = null;
            if (alreadyCommitted) return;
            if (catalogQueryTimer !== null) clearTimeout(catalogQueryTimer);
            if (event && event.isTrusted === false) {
                committedQuery = query.value;
                limit = 40;
                render();
                return;
            }
            catalogQueryTimer = setTimeout(() => {
                catalogQueryTimer = null;
                committedQuery = query.value;
                limit = 40;
                render();
            }, 100);
        });
        [source, language, category, catalogSort].forEach((input) => {
            input.addEventListener("keydown", (e) => {
                if (e.key === "Home" && input.options.length > 0) {
                    e.preventDefault();
                    input.selectedIndex = 0;
                    limit = 40;
                    render();
                    return;
                }
                if (e.key === "End" && input.options.length > 0) {
                    e.preventDefault();
                    input.selectedIndex = input.options.length - 1;
                    limit = 40;
                    render();
                    return;
                }
            });
            input.addEventListener("input", () => { limit = 40; render(); });
        });
        sheet.append(head, recent, groupToolbar, filters, list, more);
        filters.after(categoryPillsBar);
        if (browse) {
            const catalogCol = node("div", "sw-studio__store-catalog-col");
            catalogCol.append(list, more);
            const storeBody = node("div", "sw-studio__store-body");
            storeBody.append(catalogCol, storePane);
            sheet.appendChild(storeBody);
        }
        picker.appendChild(sheet);
        root.appendChild(picker);
        const keydown = (event) => {
            if (!isTopOverlayKeyTarget(picker)) return;
            if (queryComposing || event.isComposing || event.keyCode === 229) return;
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                if (browse && picker.dataset.detailOpen === "true" && win.innerWidth <= 720) {
                    delete picker.dataset.detailOpen;
                    return;
                }
                closePicker();
            }
            // T-7415 搜索框向列表 ArrowDown 导航与空结果 Enter 清空自愈
            if (doc.activeElement === query) {
                if (event.key === "ArrowDown") {
                    const firstItem = list.querySelector(".sw-studio__catalog-item");
                    if (firstItem) {
                        event.preventDefault();
                        firstItem.focus();
                        firstItem.scrollIntoView?.({block: "nearest"});
                        return;
                    }
                }
                if (event.key === "Enter" && query.value) {
                    const firstItem = list.querySelector(".sw-studio__catalog-item");
                    if (!firstItem) {
                        event.preventDefault();
                        query.value = "";
                        committedQuery = "";
                        limit = 40;
                        render();
                        return;
                    }
                }
            }
            if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) && doc.activeElement?.classList.contains("sw-studio__catalog-item")) {
                const controls = Array.from(list.querySelectorAll(".sw-studio__catalog-item"));
                const index = controls.indexOf(doc.activeElement);
                if (index >= 0) {
                    if (event.key === "ArrowUp" && index === 0) {
                        event.preventDefault();
                        query.focus();
                        return;
                    }
                    event.preventDefault();
                    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? controls.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + controls.length) % controls.length;
                    controls[nextIndex]?.focus();
                }
            }
            if (event.key === "Tab") {
                const controls = Array.from(sheet.querySelectorAll("button, input, select")).filter((el) => !el.hidden && !el.disabled);
                const first = controls[0]; const last = controls[controls.length - 1];
                if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); last?.focus(); }
                else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); first?.focus(); }
            }
        };
        // The host also listens for Escape. Capture while the nested selector is open.
        pushOverlayKeyTarget(picker);
        doc.addEventListener("keydown", keydown, true);
        pickerRelease = () => { popOverlayKeyTarget(picker); storePreview?.dispose(); doc.removeEventListener("keydown", keydown, true); };
        render(); query.focus();
    }
    syncFields();
    renderPreview();
    if (platform?.context?.objectKind === "stack" && stackTabBtn) {
        stackTabBtn.click();
    }
    const ready = load();
    const unsubscribeStore = typeof store.subscribe === "function"
        ? store.subscribe(() => refreshExternal())
        : () => {};
    // Resolve the native flags through the store as well, so a recently
    // persisted host setting wins over a stale in-memory config snapshot.
    void refreshMasterFlags();
    // T-6878（P2）：跨表面打开携带 objectId——清单就绪后定位对应片段
    // （id 精确匹配、名称回退；仅导航语义，无写入）。
    if (objectId) {
        void ready.then(() => {
            if (disposed) return;
            const target = snippets.find((item) => item && item.id === objectId)
                || snippets.find((item) => item && item.name === objectId);
            if (target) guardLeave(() => choose(target, target));
            else setStatus(t("snippetLoadFailed"), "error");
        }).catch(() => undefined);
    }
    // The platform helper is supplied by the host entry so the lazy studio
    // chunk does not create a second shared webpack chunk.  The studio keeps
    // its own dirty guard; only a discard-safe navigation reaches the host.
    if (platform?.mount && platform.labels) {
        platform.mount(root, {
            surface: "studio",
            labels: platform.labels,
            available: platform.available,
            context: platform.context || null,
            status: {state: "ready", label: locale.i18n.platformConnected || "Kernel connected"},
            onHelp: platform.onHelp,
            helpLabel: platform.helpLabel || locale.i18n.platformGuideButton || "Quick start",
            onSettings: platform.onSettings,
            settingsLabel: platform.settingsLabel || locale.i18n.settings || "Settings",
            closeHint: platform.closeHint || locale.i18n.platformCloseHint || "to close",
            onNavigate: (surface) => {
                guardLeave(() => platform.onNavigate?.(surface));
            },
            onClose: () => {
                guardLeave(() => platform.onClose?.(true));
            },
            closeLabel: locale.i18n.close || "Close",
        });
    }
    // 主工作室 Dialog 禁用了宿主默认关闭按钮，平台头部因此必须承担完整的
    // Escape 退出语义。选择器/回收站各自拦截更深层的 Escape；事件能到达这里时，
    // 只处理主表面，并继续经过脏稿守卫。
    const onStudioKeydown = (event) => {
        if (event.isComposing || event.keyCode === 229) return;
        if (event.key !== "Escape" || event.defaultPrevented) return;
        if (root.querySelector(".sw-studio__picker, .sw-studio__recycle")) return;
        event.preventDefault();
        event.stopPropagation();
        guardLeave(() => platform?.onClose?.(true));
    };
    root.addEventListener("keydown", onStudioKeydown);
    // 首焦点落到平台关闭按钮；独立装配或旧宿主没有平台头部时回退到返回按钮。
    // 这样全屏工作室打开后，键盘用户立即知道如何退出，且不会把焦点送入编辑器造成误输入。
    const initialFocus = root.querySelector(".sw-platform-header__close") || backButton;
    let initialFocusTimer = win.setTimeout(() => {
        initialFocusTimer = 0;
        if (!disposed && root.isConnected && typeof initialFocus.focus === "function") {
            initialFocus.focus({preventScroll: true});
        }
    }, 0);
    return {
        ready,
        canClose: () => {
            // T-6956：宿主发起的关闭先同步阻止；脏稿经三选一，得到明确结果后由
            // 待执行意图继续（platform.onClose 会再次触发宿主关闭）。干净则放行。
            if (busy) return false;
            if (!dirty()) return true;
            const verdict = leave.requestLeave(true, busy, () => platform.onClose?.(true));
            if (verdict.action === "confirm") openLeaveDialog();
            return false;
        },
        dispose() {
            disposed = true;
            cancelGistRequest(false);
            importPlanCancel?.();
            importPlanDialog?.destroy?.();
            importPlanDialog = null;
            groupNameDialog?.destroy?.();
            groupNameDialog = null;
            restoreDialog?.destroy?.();
            restoreDialog = null;
            for (const release of Array.from(overlayDisposables)) release();
            overlayDisposables.clear();
            overlayKeyStack.length = 0;
            aiGeneration += 1;
            cleanupAIThinking(false);
            session.draft = {...draft};
            session.baseline = baseline ? {...baseline} : null;
            clearTimeout(previewTimer);
            if (historyTimer) { win.clearTimeout(historyTimer); historyTimer = 0; }
            if (initialFocusTimer) { win.clearTimeout(initialFocusTimer); initialFocusTimer = 0; }
            pickerRelease();
            pickerOpener = null;
            root.removeEventListener("keydown", onStudioKeydown);
            preview.dispose();
            previewSaved.dispose();
            dualPaneObserver?.disconnect();
            themeObserver?.disconnect();
            ai.dispose();
            stackHandle?.dispose?.();
            stackHandle = null;
            unsubscribeStore();
            store.dispose();
            root.replaceChildren();
        },
    };
}

module.exports = {mountSnippetStudio, mountSnippetStackView};
