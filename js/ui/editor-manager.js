/**
 * editor-manager.js
 * Wraps Monaco Editor for input (editable) and output (read-only) editor instances.
 * Registers VBA as a custom language with Monarch tokenizer.
 */

/**
 * Returns a Promise that resolves when Monaco Editor is loaded via the AMD require.
 * @returns {Promise<void>}
 */
export function waitForMonaco() {
    return new Promise((resolve, reject) => {
        if (typeof monaco !== 'undefined') {
            resolve();
            return;
        }

        if (typeof require === 'undefined') {
            reject(new Error('AMD require (Monaco loader) is not available.'));
            return;
        }

        require(['vs/editor/editor.main'], () => {
            resolve();
        }, (err) => {
            reject(err);
        });
    });
}

/**
 * Registers VBA as a custom language in Monaco with Monarch tokenizer.
 */
function registerVBALanguage() {
    if (monaco.languages.getLanguages().some((lang) => lang.id === 'vba')) {
        return;
    }

    monaco.languages.register({ id: 'vba' });

    monaco.languages.setMonarchTokensProvider('vba', {
        ignoreCase: true,

        keywords: [
            'Sub', 'End', 'Function', 'Dim', 'As', 'Set', 'Let',
            'Public', 'Private', 'Friend', 'Static',
            'If', 'Then', 'Else', 'ElseIf', 'End If',
            'For', 'To', 'Step', 'Next',
            'Do', 'Loop', 'While', 'Wend', 'Until',
            'With', 'End With',
            'Select', 'Case', 'End Select',
            'GoTo', 'GoSub', 'Return',
            'On', 'Error', 'Resume',
            'Exit', 'Call',
            'Option', 'Explicit', 'Compare', 'Base',
            'Property', 'Get', 'ByVal', 'ByRef', 'Optional', 'ParamArray',
            'ReDim', 'Preserve', 'Erase',
            'Not', 'And', 'Or', 'Xor', 'Mod', 'Is', 'Like',
            'True', 'False', 'Nothing', 'Null', 'Empty',
            'New', 'Me', 'TypeOf',
            'Const', 'Enum', 'Type',
            'Each', 'In',
            'RaiseEvent', 'Event',
            'Implements',
            'MsgBox', 'InputBox', 'Debug', 'Print',
            'DoEvents', 'Stop'
        ],

        typeKeywords: [
            'String', 'Integer', 'Long', 'Double', 'Single',
            'Boolean', 'Variant', 'Object', 'Date',
            'Byte', 'Currency', 'Decimal', 'LongLong', 'LongPtr',
            'Any'
        ],

        tokenizer: {
            root: [
                // Comments (single quote to end of line)
                [/'.*$/, 'comment'],
                [/\bRem\b.*$/, 'comment'],

                // Strings (double-quoted)
                [/"([^"\\]|\\.)*$/, 'string.invalid'],  // unterminated string
                [/"/, 'string', '@string'],

                // Numbers
                [/\b\d+(\.\d+)?([eE][+-]?\d+)?\b/, 'number'],
                [/&[hH][0-9a-fA-F]+&?/, 'number.hex'],
                [/&[oO][0-7]+&?/, 'number.octal'],

                // Identifiers and keywords
                [/[a-zA-Z_]\w*/, {
                    cases: {
                        '@typeKeywords': 'type',
                        '@keywords': 'keyword',
                        '@default': 'identifier'
                    }
                }],

                // Operators
                [/[<>=!]+/, 'operator'],
                [/[+\-*/\\^&]/, 'operator'],

                // Delimiters
                [/[()[\],;:.]/, 'delimiter'],

                // Whitespace
                [/\s+/, 'white']
            ],

            string: [
                [/""/, 'string.escape'],       // escaped double quote in VBA
                [/[^"]+/, 'string'],
                [/"/, 'string', '@pop']
            ]
        }
    });
}

/**
 * Maps a language string to the Monaco language id.
 * @param {string} language
 * @returns {string}
 */
function toMonacoLanguage(language) {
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

/**
 * Maps a violation severity string to a Monaco MarkerSeverity value.
 * @param {string} severity
 * @returns {number}
 */
function toMarkerSeverity(severity) {
    switch (severity) {
        case 'error':
            return monaco.MarkerSeverity.Error;
        case 'warning':
            return monaco.MarkerSeverity.Warning;
        case 'info':
            return monaco.MarkerSeverity.Info;
        case 'suggestion':
            return monaco.MarkerSeverity.Hint;
        default:
            return monaco.MarkerSeverity.Info;
    }
}

const EDITOR_OPTIONS = {
    automaticLayout: true,
    minimap: { enabled: false },
    fontSize: 14,
    lineNumbers: 'on',
    wordWrap: 'on',
    scrollBeyondLastLine: false,
    tabSize: 4
};

export class EditorManager {
    /**
     * @param {string} inputContainerId  - DOM id for the input editor container
     * @param {string} outputContainerId - DOM id for the output editor container
     */
    constructor(inputContainerId, outputContainerId) {
        this._inputContainer = document.getElementById(inputContainerId);
        this._outputContainer = document.getElementById(outputContainerId);

        if (!this._inputContainer) {
            throw new Error(`Input container element not found: #${inputContainerId}`);
        }
        if (!this._outputContainer) {
            throw new Error(`Output container element not found: #${outputContainerId}`);
        }

        // Register VBA language before creating editors
        registerVBALanguage();

        // Create the input editor (editable)
        this._inputEditor = monaco.editor.create(this._inputContainer, {
            ...EDITOR_OPTIONS,
            theme: 'vs-dark',
            language: 'plaintext',
            value: ''
        });

        // Create the output editor (read-only)
        this._outputEditor = monaco.editor.create(this._outputContainer, {
            ...EDITOR_OPTIONS,
            theme: 'vs-dark',
            language: 'plaintext',
            value: '',
            readOnly: true
        });
    }

    /**
     * Returns the current content of the input editor.
     * @returns {string}
     */
    getInputValue() {
        return this._inputEditor.getValue();
    }

    /**
     * Sets the content and language mode of the input editor.
     * @param {string} code
     * @param {string} [language]
     */
    setInputValue(code, language) {
        this._inputEditor.setValue(code);
        if (language) {
            const monacoLang = toMonacoLanguage(language);
            monaco.editor.setModelLanguage(this._inputEditor.getModel(), monacoLang);
        }
    }

    /**
     * Sets the content and language mode of the output editor.
     * @param {string} code
     * @param {string} [language]
     */
    setOutputValue(code, language) {
        this._outputEditor.setValue(code);
        if (language) {
            const monacoLang = toMonacoLanguage(language);
            monaco.editor.setModelLanguage(this._outputEditor.getModel(), monacoLang);
        }
    }

    /**
     * Changes the language mode on the input editor.
     * @param {string} language
     */
    setLanguageMode(language) {
        const monacoLang = toMonacoLanguage(language);
        monaco.editor.setModelLanguage(this._inputEditor.getModel(), monacoLang);
    }

    /**
     * Registers a callback to be invoked whenever the input editor content changes.
     * @param {Function} callback
     */
    onContentChange(callback) {
        this._inputEditor.onDidChangeModelContent(() => {
            callback(this._inputEditor.getValue());
        });
    }

    /**
     * Sets Monaco editor markers (squiggly underlines) on the input editor
     * based on the provided violations array.
     * @param {Array} violations - Array of violation objects from RuleEngine
     */
    setMarkers(violations) {
        const model = this._inputEditor.getModel();
        if (!model) return;

        const markers = violations.map((v) => {
            const line = v.line || 1;
            const lineContent = model.getLineContent(line);
            const endColumn = lineContent ? lineContent.length + 1 : 1;

            return {
                severity: toMarkerSeverity(v.severity),
                message: `[${v.ruleId || 'rule'}] ${v.message}`,
                startLineNumber: line,
                startColumn: 1,
                endLineNumber: line,
                endColumn: endColumn,
                source: 'Code Quality Enforcer'
            };
        });

        monaco.editor.setModelMarkers(model, 'code-quality-enforcer', markers);
    }

    /**
     * Clears all markers from the input editor.
     */
    clearMarkers() {
        const model = this._inputEditor.getModel();
        if (model) {
            monaco.editor.setModelMarkers(model, 'code-quality-enforcer', []);
        }
    }

    /**
     * Disposes both editor instances and releases resources.
     */
    dispose() {
        if (this._inputEditor) {
            this._inputEditor.dispose();
            this._inputEditor = null;
        }
        if (this._outputEditor) {
            this._outputEditor.dispose();
            this._outputEditor = null;
        }
    }

    /**
     * Forces a re-layout of both editors (useful after container resize).
     */
    layout() {
        if (this._inputEditor) {
            this._inputEditor.layout();
        }
        if (this._outputEditor) {
            this._outputEditor.layout();
        }
    }
}
