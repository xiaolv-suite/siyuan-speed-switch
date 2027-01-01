"use strict";

import {createNavigationActionHandlers} from "./agent-host-actions";
import {createDocumentSetRestoreHandler} from "./agent-document-set-actions";
import {createWriteActionHandlers} from "./agent-write-actions";

// Compose all fixed workspace actions without capturing Plugin state.  Each
// group receives its own host callbacks, so tests and older SiYuan adapters can
// replace one boundary without changing the plan executor.
function createWorkspaceHostHandlers(options: any = {}) {
    const navigation = createNavigationActionHandlers(options.navigation || options);
    const restoreDocumentSet = createDocumentSetRestoreHandler(options.documentSet || {});
    const writes = createWriteActionHandlers(options.write || {});
    return Object.freeze({
        openDocument: navigation.openDocument,
        openDocuments: navigation.openDocuments,
        restoreDocumentSet,
        updateTaskStatus: writes.updateTaskStatus,
        createDocument: writes.createDocument,
        appendToJournal: writes.appendToJournal,
    });
}

export {createWorkspaceHostHandlers};
