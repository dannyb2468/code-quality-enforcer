/**
 * diff-viewer.js
 * Wraps Monaco's built-in diff editor for showing original vs modified code side-by-side.
 */

export class DiffViewer {
    /**
     * @param {string} containerId - DOM id of the container element for the diff editor
     */
    constructor(containerId) {
        this._container = document.getElementById(containerId);
        if (!this._container) {
            throw new Error(`Diff viewer container element not found: #${containerId}`);
        }

        this._diffEditor = null;
    }

    /**
     * Creates or updates the diff editor to show original vs modified code.
     * @param {string} originalCode  - The original (left) code
     * @param {string} modifiedCode  - The modified (right) code
     * @param {string} [language]    - The language id for syntax highlighting
     */
    show(originalCode, modifiedCode, language) {
        const lang = this._resolveLanguage(language);

        if (!this._diffEditor) {
            this._diffEditor = monaco.editor.createDiffEditor(this._container, {
                readOnly: true,
                renderSideBySide: true,
                automaticLayout: true,
                enableSplitViewResizing: true,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                fontSize: 14
            });
        }

        const originalModel = monaco.editor.createModel(originalCode, lang);
        const modifiedModel = monaco.editor.createModel(modifiedCode, lang);

        this._diffEditor.setModel({
            original: originalModel,
            modified: modifiedModel
        });
    }

    /**
     * Disposes the diff editor and releases resources.
     */
    dispose() {
        if (this._diffEditor) {
            // Dispose the models first
            const model = this._diffEditor.getModel();
            if (model) {
                if (model.original) model.original.dispose();
                if (model.modified) model.modified.dispose();
            }
            this._diffEditor.dispose();
            this._diffEditor = null;
        }
    }

    /**
     * Forces a re-layout of the diff editor (useful after container resize).
     */
    layout() {
        if (this._diffEditor) {
            this._diffEditor.layout();
        }
    }

    /**
     * Resolves a language string to a Monaco-compatible language id.
     * @param {string} language
     * @returns {string}
     */
    _resolveLanguage(language) {
        switch (language) {
            case 'powershell':
            case 'ps':
                return 'powershell';
            case 'vba':
                return 'vba';
            default:
                return language || 'plaintext';
        }
    }
}
