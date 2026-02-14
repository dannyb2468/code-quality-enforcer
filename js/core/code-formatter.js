/**
 * code-formatter.js
 *
 * Comprehensive formatter for PowerShell and VBA code.
 * Focuses on consistent, readable output:
 *   - Proper indentation (configurable indent size)
 *   - Consistent blank-line spacing (max 1 blank between code blocks)
 *   - Operator spacing (x=10 → x = 10)
 *   - Comma spacing (Func(a,b) → Func(a, b))
 *   - camelCase local variables, PascalCase functions/params
 *   - VBA keyword casing normalization
 *   - PS: Auto-inject [CmdletBinding()] and param() blocks
 *   - PS: Convert inline function params to param block
 *   - Trailing whitespace removal
 *   - Consistent line endings
 */

export class CodeFormatter {
    constructor(options = {}) {
        this.indentSize = options.indentSize || 4;
        this.indentChar = options.indentChar || ' ';
        this.enforceCamelCase = options.enforceCamelCase !== false;
        this.normalizeKeywords = options.normalizeKeywords !== false;
        this.maxConsecutiveBlanks = options.maxConsecutiveBlanks || 1;
        this.injectCmdletBinding = options.injectCmdletBinding !== false;
        this.operatorSpacing = options.operatorSpacing !== false;
        this.commaSpacing = options.commaSpacing !== false;
    }

    /**
     * Format code for the given language.
     * @param {string} code
     * @param {string} language - 'powershell' or 'vba'
     * @returns {string}
     */
    format(code, language) {
        if (!code || !code.trim()) return code;

        // Normalize line endings to \n
        let normalized = code.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

        if (language === 'powershell') return this._formatPowerShell(normalized);
        if (language === 'vba') return this._formatVba(normalized);
        return normalized;
    }

    // =========================================================================
    // PowerShell Formatter
    // =========================================================================

    _formatPowerShell(code) {
        // Pass 0: Structural transforms (before indentation)
        if (this.injectCmdletBinding) {
            code = this._psInjectCmdletBindingAndParam(code);
        }

        // Pass 1: Operator & comma spacing
        if (this.operatorSpacing || this.commaSpacing) {
            code = this._psSpacing(code);
        }

        // Pass 2: Indentation
        const lines = code.split('\n');
        let indentLevel = 0;
        const result = [];
        let consecutiveBlanks = 0;

        for (const rawLine of lines) {
            const trimmed = rawLine.trim();

            // --- Blank line handling ---
            if (!trimmed) {
                consecutiveBlanks++;
                if (consecutiveBlanks <= this.maxConsecutiveBlanks) result.push('');
                continue;
            }
            consecutiveBlanks = 0;

            // --- Dedent BEFORE this line ---
            if (/^\}/.test(trimmed)) {
                indentLevel = Math.max(0, indentLevel - 1);
            }
            if (/^\)/.test(trimmed) && indentLevel > 0) {
                indentLevel--;
            }

            // --- Write the line ---
            const indent = this.indentChar.repeat(this.indentSize * indentLevel);
            result.push(indent + trimmed);

            // --- Indent AFTER this line ---
            if (/\{\s*$/.test(trimmed) && !/^\s*#/.test(trimmed)) {
                indentLevel++;
            }
            if (/^param\s*\(\s*$/i.test(trimmed)) {
                indentLevel++;
            }
        }

        let formatted = result.join('\n');

        // Pass 3: camelCase local variables
        if (this.enforceCamelCase) {
            formatted = this._enforcePsCamelCase(formatted);
        }

        // Final cleanup
        formatted = formatted.split('\n').map(l => l.trimEnd()).join('\n');
        formatted = formatted.trimEnd() + '\n';

        return formatted;
    }

    // =========================================================================
    // PS: Auto-inject [CmdletBinding()] and param() blocks
    // =========================================================================

    /**
     * For each function definition:
     *   1. If function has inline params like `function Foo($x, $y)`,
     *      convert to a proper param() block.
     *   2. If function has no [CmdletBinding()], inject it.
     *   3. If function has no param() block at all, add an empty one.
     */
    _psInjectCmdletBindingAndParam(code) {
        const lines = code.split('\n');
        const result = [];

        let i = 0;
        while (i < lines.length) {
            const line = lines[i];
            const trimmed = line.trim();

            // Match: function Name { or function Name($params) {
            const funcMatch = trimmed.match(
                /^function\s+([\w-]+)\s*(\(([^)]*)\))?\s*\{?\s*$/i
            );

            if (!funcMatch) {
                result.push(line);
                i++;
                continue;
            }

            const funcName = funcMatch[1];
            const hasInlineParams = !!funcMatch[2];
            const inlineParamsStr = funcMatch[3] || '';
            const hasOpenBrace = trimmed.endsWith('{');

            // Push the function line (without inline params)
            if (hasOpenBrace) {
                result.push(line.replace(/\s*\([^)]*\)\s*\{/, ' {'));
            } else {
                result.push(line.replace(/\s*\([^)]*\)/, ''));
            }

            // If brace wasn't on this line, scan for it
            if (!hasOpenBrace) {
                i++;
                while (i < lines.length) {
                    const nextTrimmed = lines[i].trim();
                    result.push(lines[i]);
                    i++;
                    if (nextTrimmed === '{') break;
                    if (nextTrimmed.endsWith('{')) break;
                }
            } else {
                i++;
            }

            // Now scan the function body for existing [CmdletBinding()] and param()
            const bodyStartIdx = result.length;
            let hasCmdletBinding = false;
            let hasParamBlock = false;
            let braceDepth = 1;
            const bodyLines = [];

            while (i < lines.length && braceDepth > 0) {
                const bodyLine = lines[i];
                const bodyTrimmed = bodyLine.trim();

                // Track brace depth
                for (const ch of bodyTrimmed) {
                    if (ch === '{') braceDepth++;
                    if (ch === '}') braceDepth--;
                }

                if (/\[CmdletBinding/i.test(bodyTrimmed)) hasCmdletBinding = true;
                if (/\bparam\s*\(/i.test(bodyTrimmed)) hasParamBlock = true;

                bodyLines.push(bodyLine);
                i++;
            }

            // Build injection block
            const indent = this.indentChar.repeat(this.indentSize);
            const indent2 = this.indentChar.repeat(this.indentSize * 2);

            if (!hasCmdletBinding && !hasParamBlock) {
                // Inject both [CmdletBinding()] and param()
                result.push(`${indent}[CmdletBinding()]`);

                if (hasInlineParams && inlineParamsStr.trim()) {
                    // Convert inline params to param block
                    const params = this._parseInlineParams(inlineParamsStr);
                    result.push(`${indent}param(`);
                    params.forEach((p, idx) => {
                        const comma = idx < params.length - 1 ? ',' : '';
                        result.push(`${indent2}${p}${comma}`);
                    });
                    result.push(`${indent})`);
                } else {
                    result.push(`${indent}param()`);
                }
                result.push('');
            } else if (!hasCmdletBinding && hasParamBlock) {
                // Just inject [CmdletBinding()] before the param block
                // Find where param is and insert before it
                let injected = false;
                for (const bodyLine of bodyLines) {
                    if (!injected && /\bparam\s*\(/i.test(bodyLine.trim())) {
                        result.push(`${indent}[CmdletBinding()]`);
                        injected = true;
                    }
                    result.push(bodyLine);
                }
                continue; // skip the default body push below
            } else if (hasCmdletBinding && !hasParamBlock) {
                // Has CmdletBinding but no param — add param after CmdletBinding
                let injected = false;
                for (const bodyLine of bodyLines) {
                    result.push(bodyLine);
                    if (!injected && /\[CmdletBinding/i.test(bodyLine.trim())) {
                        if (hasInlineParams && inlineParamsStr.trim()) {
                            const params = this._parseInlineParams(inlineParamsStr);
                            result.push(`${indent}param(`);
                            params.forEach((p, idx) => {
                                const comma = idx < params.length - 1 ? ',' : '';
                                result.push(`${indent2}${p}${comma}`);
                            });
                            result.push(`${indent})`);
                        } else {
                            result.push(`${indent}param()`);
                        }
                        result.push('');
                        injected = true;
                    }
                }
                continue;
            }

            // Push remaining body lines
            for (const bodyLine of bodyLines) {
                result.push(bodyLine);
            }
        }

        return result.join('\n');
    }

    /**
     * Parse inline PowerShell function params.
     * Input: "$Path, $Days = 30, [string]$Name"
     * Output: ["$Path", "$Days = 30", "[string]$Name"]
     */
    _parseInlineParams(paramsStr) {
        return paramsStr
            .split(',')
            .map(p => p.trim())
            .filter(p => p.length > 0);
    }

    // =========================================================================
    // PS: Operator & comma spacing
    // =========================================================================

    _psSpacing(code) {
        return code.split('\n').map(line => {
            const trimmed = line.trim();
            // Skip comments
            if (trimmed.startsWith('#') || trimmed.startsWith('<#')) return line;

            // Work with the line preserving leading whitespace
            const leadingWs = line.match(/^(\s*)/)[1];
            let codePart = line.substring(leadingWs.length);

            // Don't modify content inside strings
            codePart = this._processOutsideStrings(codePart, (segment) => {
                if (this.operatorSpacing) {
                    segment = this._normalizeOperators(segment, 'ps');
                }
                if (this.commaSpacing) {
                    segment = this._normalizeCommas(segment);
                }
                return segment;
            });

            return leadingWs + codePart;
        }).join('\n');
    }

    // =========================================================================
    // VBA Formatter
    // =========================================================================

    _formatVba(code) {
        // Pass 0: Operator & comma spacing (before indentation)
        if (this.operatorSpacing || this.commaSpacing) {
            code = this._vbaSpacing(code);
        }

        // Pass 1: Indentation
        const lines = code.split('\n');
        let indentLevel = 0;
        const result = [];
        let consecutiveBlanks = 0;
        let inSelectCase = false;
        let caseBodyIndented = false;

        for (const rawLine of lines) {
            const trimmed = rawLine.trim();

            if (!trimmed) {
                consecutiveBlanks++;
                if (consecutiveBlanks <= this.maxConsecutiveBlanks) result.push('');
                continue;
            }
            consecutiveBlanks = 0;

            // --- Dedent BEFORE this line ---
            if (/^End\s+Select\b/i.test(trimmed)) {
                // Undo case body indent (if last Case had body)
                if (caseBodyIndented) indentLevel = Math.max(0, indentLevel - 1);
                // Undo case label indent
                indentLevel = Math.max(0, indentLevel - 1);
                // End Select sits at the same level as Select Case (no extra dedent)
                inSelectCase = false;
                caseBodyIndented = false;
            }
            else if (/^End\s+(Sub|Function|If|With|Property|Type|Enum)\b/i.test(trimmed)) {
                indentLevel = Math.max(0, indentLevel - 1);
            }
            else if (/^(Next\b|Loop\b|Wend\b)/i.test(trimmed)) {
                indentLevel = Math.max(0, indentLevel - 1);
            }
            else if (/^(Else\b|ElseIf\b)/i.test(trimmed)) {
                indentLevel = Math.max(0, indentLevel - 1);
            }
            else if (/^Case\b/i.test(trimmed) && inSelectCase) {
                if (caseBodyIndented) {
                    indentLevel = Math.max(0, indentLevel - 1);
                    caseBodyIndented = false;
                }
            }

            const indent = this.indentChar.repeat(this.indentSize * indentLevel);
            result.push(indent + trimmed);

            // --- Indent AFTER this line ---
            if (/^(Public\s+|Private\s+|Friend\s+)?(Static\s+)?(Sub|Function|Property)\s/i.test(trimmed)) {
                indentLevel++;
            }
            else if (/^If\b.*\bThen\s*$/i.test(trimmed)) {
                indentLevel++;
            }
            else if (/^Select\s+Case\b/i.test(trimmed)) {
                indentLevel++;
                inSelectCase = true;
                caseBodyIndented = false;
            }
            else if (/^(For\s|For\s+Each\s|Do\b|With\s|While\s)/i.test(trimmed)) {
                indentLevel++;
            }
            else if (/^(Else\b|ElseIf\b.*\bThen\s*$)/i.test(trimmed)) {
                indentLevel++;
            }
            else if (/^(Public\s+|Private\s+)?(Type|Enum)\s/i.test(trimmed)) {
                indentLevel++;
            }
            else if (/^Case\b/i.test(trimmed) && inSelectCase) {
                indentLevel++;
                caseBodyIndented = true;
            }
        }

        let formatted = result.join('\n');

        // Pass 2: Normalize VBA keywords
        if (this.normalizeKeywords) {
            formatted = this._normalizeVbaKeywords(formatted);
        }

        // Pass 3: PascalCase procedure names
        formatted = this._pascalCaseVbaProcNames(formatted);

        // Pass 4: camelCase local variables
        if (this.enforceCamelCase) {
            formatted = this._enforceVbaCamelCase(formatted);
        }

        // Final cleanup
        formatted = formatted.split('\n').map(l => l.trimEnd()).join('\n');
        formatted = formatted.trimEnd() + '\n';

        return formatted;
    }

    // =========================================================================
    // VBA: Operator & comma spacing
    // =========================================================================

    _vbaSpacing(code) {
        return code.split('\n').map(line => {
            const trimmed = line.trim();
            // Skip comment-only lines
            if (trimmed.startsWith("'") || /^\s*Rem\b/i.test(trimmed)) return line;

            const leadingWs = line.match(/^(\s*)/)[1];
            let codePart = line.substring(leadingWs.length);

            // Split at comment boundary
            const commentIdx = this._findVbaCommentStart(codePart);
            const code_ = commentIdx >= 0 ? codePart.substring(0, commentIdx) : codePart;
            const comment_ = commentIdx >= 0 ? codePart.substring(commentIdx) : '';

            let fixedCode = this._processOutsideStrings(code_, (segment) => {
                if (this.operatorSpacing) {
                    segment = this._normalizeOperators(segment, 'vba');
                }
                if (this.commaSpacing) {
                    segment = this._normalizeCommas(segment);
                }
                return segment;
            });

            return leadingWs + fixedCode + comment_;
        }).join('\n');
    }

    // =========================================================================
    // Shared: Operator & comma normalization
    // =========================================================================

    /**
     * Normalize operator spacing in a code segment (no strings).
     * Adds spaces around =, <>, >=, <=, +=, -=, etc.
     * Careful not to break:
     *   - Named params: -Filter *, $x = default
     *   - Comparison: -eq -ne -gt -lt etc. (PS)
     *   - Type casts: [string]$x
     *   - Negative numbers: -1
     */
    _normalizeOperators(segment, language) {
        // Step 1: Normalize multi-char operators FIRST (order matters)
        segment = segment.replace(/\s*<>\s*/g, ' <> ');
        segment = segment.replace(/\s*>=\s*/g, ' >= ');
        segment = segment.replace(/\s*<=\s*/g, ' <= ');
        segment = segment.replace(/\s*\+=\s*/g, ' += ');
        segment = segment.replace(/\s*-=\s*/g, ' -= ');
        segment = segment.replace(/\s*\*=\s*/g, ' *= ');
        segment = segment.replace(/\s*\/=\s*/g, ' /= ');

        // Step 2: Single = (not preceded by <, >, +, -, *, /, !, = and not followed by =)
        segment = segment.replace(/(?<![<>+\-*/=!])\s*=\s*(?!=)/g, ' = ');

        // Step 3: Arithmetic operators + - * /
        // For VBA: safe to space these since VBA doesn't use hyphens in identifiers.
        // For PowerShell: SKIP arithmetic spacing — the hyphen is integral to cmdlet
        // names (Get-Process, Invoke-RestMethod) and PS comparison operators (-gt, -lt).
        // Spacing + * / would also be risky with PS splat operators, wildcards, etc.
        if (language === 'vba') {
            segment = segment.replace(/(\w|\)|\])\s*\+\s*(?=\w|\$|\()/g, '$1 + ');
            segment = segment.replace(/(\w|\)|\])\s*-\s*(?=\w|\$|\()/g, '$1 - ');
            segment = segment.replace(/(\w|\)|\])\s*\*\s*(?=\w|\$|\()/g, '$1 * ');
            segment = segment.replace(/(\w|\)|\])\s*\/\s*(?=\w|\$|\()/g, '$1 / ');
            // VBA concatenation: & should have spaces (but not &&)
            segment = segment.replace(/\s*&\s*(?!&)/g, ' & ');
        }

        // Clean up any double/triple spaces introduced
        segment = segment.replace(/  +/g, ' ');

        return segment;
    }

    /**
     * Normalize comma spacing: ensure space after comma, no space before.
     */
    _normalizeCommas(segment) {
        // Remove space before comma, add space after comma
        segment = segment.replace(/\s*,\s*/g, ', ');
        return segment;
    }

    /**
     * Process a code line, applying a transform function only to segments
     * that are outside of string literals.
     *
     * For PS: handles "double" and 'single' quoted strings.
     * For VBA: handles "double" quoted strings ('' is escape, not string).
     */
    _processOutsideStrings(code, transform) {
        const parts = [];
        let current = '';
        let inString = false;
        let stringChar = '';

        for (let i = 0; i < code.length; i++) {
            const ch = code[i];

            if (inString) {
                current += ch;
                // Check for string end
                if (ch === stringChar) {
                    // VBA: "" is escaped quote, not end of string
                    if (stringChar === '"' && i + 1 < code.length && code[i + 1] === '"') {
                        current += code[i + 1];
                        i++;
                        continue;
                    }
                    // End of string
                    parts.push(current);
                    current = '';
                    inString = false;
                }
            } else {
                if (ch === '"' || ch === "'") {
                    // Flush current code segment through transform
                    if (current) {
                        parts.push(transform(current));
                        current = '';
                    }
                    // Start string
                    inString = true;
                    stringChar = ch;
                    current = ch;
                } else {
                    current += ch;
                }
            }
        }

        // Flush remaining
        if (current) {
            parts.push(inString ? current : transform(current));
        }

        return parts.join('');
    }

    // =========================================================================
    // VBA Keyword Normalization
    // =========================================================================

    _normalizeVbaKeywords(code) {
        const keywords = {
            'option explicit': 'Option Explicit',
            'option compare': 'Option Compare',
            'option base': 'Option Base',
            'end sub': 'End Sub',
            'end function': 'End Function',
            'end if': 'End If',
            'end with': 'End With',
            'end select': 'End Select',
            'end property': 'End Property',
            'end type': 'End Type',
            'end enum': 'End Enum',
            'select case': 'Select Case',
            'for each': 'For Each',
            'on error goto': 'On Error GoTo',
            'on error resume next': 'On Error Resume Next',
            'exit sub': 'Exit Sub',
            'exit function': 'Exit Function',
            'exit for': 'Exit For',
            'exit do': 'Exit Do',
            'do while': 'Do While',
            'do until': 'Do Until',
            'loop while': 'Loop While',
            'loop until': 'Loop Until',
            'go to': 'GoTo',
            'go sub': 'GoSub',
        };

        const singleKeywords = [
            'Sub', 'Function', 'Dim', 'As', 'Set', 'Let', 'Call',
            'Public', 'Private', 'Friend', 'Static', 'Const',
            'If', 'Then', 'Else', 'ElseIf',
            'For', 'To', 'Step', 'Next',
            'Do', 'Loop', 'While', 'Wend', 'Until',
            'With', 'Select', 'Case',
            'GoTo', 'GoSub', 'Return', 'Resume',
            'On', 'Error', 'Exit',
            'Property', 'Get', 'ByVal', 'ByRef', 'Optional', 'ParamArray',
            'ReDim', 'Preserve', 'Erase',
            'Not', 'And', 'Or', 'Xor', 'Mod', 'Is', 'Like',
            'True', 'False', 'Nothing', 'Null', 'Empty',
            'New', 'Me', 'TypeOf', 'Type', 'Enum',
            'Each', 'In', 'Implements', 'RaiseEvent', 'Event',
            'String', 'Integer', 'Long', 'Double', 'Single',
            'Boolean', 'Variant', 'Object', 'Date', 'Byte',
            'Currency', 'Decimal', 'LongLong', 'LongPtr',
            'Debug', 'Print', 'MsgBox', 'InputBox',
        ];

        let result = code;

        result = result.split('\n').map(line => {
            const commentIdx = this._findVbaCommentStart(line);
            if (commentIdx === 0) return line;

            const codePart = commentIdx > 0 ? line.substring(0, commentIdx) : line;
            const commentPart = commentIdx > 0 ? line.substring(commentIdx) : '';

            let fixedCode = codePart;

            for (const [lower, proper] of Object.entries(keywords)) {
                const regex = new RegExp('\\b' + lower.replace(/\s+/g, '\\s+') + '\\b', 'gi');
                fixedCode = fixedCode.replace(regex, proper);
            }

            for (const kw of singleKeywords) {
                const regex = new RegExp('\\b' + kw + '\\b', 'gi');
                fixedCode = fixedCode.replace(regex, (match) => {
                    if (match === kw) return match;
                    return kw;
                });
            }

            return fixedCode + commentPart;
        }).join('\n');

        return result;
    }

    _findVbaCommentStart(line) {
        let inString = false;
        for (let i = 0; i < line.length; i++) {
            if (line[i] === '"') inString = !inString;
            else if (line[i] === "'" && !inString) return i;
        }
        return -1;
    }

    // =========================================================================
    // PascalCase VBA procedure names
    // =========================================================================

    _pascalCaseVbaProcNames(code) {
        const procPattern = /^(\s*(?:Public\s+|Private\s+|Friend\s+)?(?:Static\s+)?(?:Sub|Function|Property\s+(?:Get|Let|Set))\s+)([a-zA-Z_]\w*)/gim;
        const renameMap = new Map();

        let match;
        while ((match = procPattern.exec(code)) !== null) {
            const name = match[2];
            if (name.includes('_')) continue;

            const pascal = name.charAt(0).toUpperCase() + name.slice(1);
            if (pascal !== name) {
                renameMap.set(name, pascal);
            }
        }

        let result = code;
        for (const [oldName, newName] of renameMap) {
            const escaped = oldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp('\\b' + escaped + '\\b', 'g');
            result = result.replace(regex, newName);
        }

        return result;
    }

    // =========================================================================
    // camelCase enforcement — PowerShell
    // =========================================================================

    _enforcePsCamelCase(code) {
        const psAutoVars = new Set([
            'true', 'false', 'null', '_',
            'psscriptroot', 'pscmdlet', 'psboundparameters', 'pscommandpath',
            'psversiontable', 'psculture', 'psuiculture', 'pshome',
            'error', 'host', 'pid', 'profile', 'stacktrace',
            'input', 'args', 'myinvocation', 'executioncontext',
            'lastexitcode', 'matches', 'ofs', 'foreach', 'switch',
            'env', 'global', 'local', 'private', 'script', 'using', 'workflow',
        ]);

        const lines = code.split('\n');
        const renameMap = new Map();

        let insideParam = false;
        let parenDepth = 0;

        for (const line of lines) {
            const trimmed = line.trim();

            if (/\bparam\s*\(/i.test(trimmed)) {
                insideParam = true;
                parenDepth = 0;
                for (const ch of trimmed) {
                    if (ch === '(') parenDepth++;
                    if (ch === ')') parenDepth--;
                }
                if (parenDepth <= 0) insideParam = false;
                continue;
            }
            if (insideParam) {
                for (const ch of trimmed) {
                    if (ch === '(') parenDepth++;
                    if (ch === ')') parenDepth--;
                }
                if (parenDepth <= 0) insideParam = false;
                continue;
            }

            if (trimmed.startsWith('#') || trimmed.startsWith('<#')) continue;

            const patterns = [
                /\$([a-zA-Z_][a-zA-Z0-9_]*)\s*[+\-\*\/]?=/g,
                /\bforeach\s*\(\s*\$([a-zA-Z_][a-zA-Z0-9_]*)\s+in\b/gi,
                /\bfor\s*\(\s*\$([a-zA-Z_][a-zA-Z0-9_]*)\s*=/gi,
            ];

            for (const pat of patterns) {
                pat.lastIndex = 0;
                let m;
                while ((m = pat.exec(line)) !== null) {
                    const name = m[1];
                    if (name.length <= 1) continue;
                    if (psAutoVars.has(name.toLowerCase())) continue;

                    if (!/^[a-z][a-zA-Z0-9]*$/.test(name)) {
                        const camel = this._toCamelCase(name);
                        if (camel !== name) renameMap.set(name, camel);
                    }
                }
            }
        }

        let result = code;
        for (const [oldName, newName] of renameMap) {
            const escaped = oldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp('\\$' + escaped + '(?![a-zA-Z0-9_])', 'g');
            result = result.replace(regex, '$' + newName);
        }

        return result;
    }

    // =========================================================================
    // camelCase enforcement — VBA
    // =========================================================================

    _enforceVbaCamelCase(code) {
        const lines = code.split('\n');
        const renameMap = new Map();

        for (const line of lines) {
            const trimmed = line.trim();

            if (!/^\s*(Dim|Private|Public)\s+/i.test(trimmed)) continue;
            if (/\bConst\b/i.test(trimmed)) continue;
            if (/^\s*(Public|Private|Friend)\s+(Sub|Function|Property|Const|Enum|Type)\b/i.test(trimmed)) continue;

            const codePart = this._stripVbaComment(trimmed);
            const declMatch = codePart.match(/\b(?:Dim|Private|Public)\s+(.*)/i);
            if (!declMatch) continue;

            const segments = declMatch[1].split(',');
            for (const segment of segments) {
                const seg = segment.trim();
                if (!seg) continue;

                const varMatch = seg.match(/^(\w+)/);
                if (!varMatch) continue;

                const varName = varMatch[1];
                if (varName.length <= 1) continue;

                if (!/^[a-z][a-zA-Z0-9]*$/.test(varName)) {
                    const camel = this._toCamelCase(varName);
                    if (camel !== varName) renameMap.set(varName, camel);
                }
            }
        }

        let result = code;
        for (const [oldName, newName] of renameMap) {
            const escaped = oldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp('\\b' + escaped + '\\b', 'g');
            result = result.replace(regex, newName);
        }

        return result;
    }

    // =========================================================================
    // Shared helpers
    // =========================================================================

    _toCamelCase(str) {
        if (!str || str.length === 0) return str;

        if (/^[A-Z][A-Z0-9_]*$/.test(str)) {
            return str
                .toLowerCase()
                .split('_')
                .filter(p => p.length > 0)
                .map((p, i) => i === 0 ? p : p.charAt(0).toUpperCase() + p.slice(1))
                .join('');
        }

        if (str.includes('_')) {
            return str
                .split('_')
                .filter(p => p.length > 0)
                .map((p, i) => i === 0
                    ? p.charAt(0).toLowerCase() + p.slice(1)
                    : p.charAt(0).toUpperCase() + p.slice(1))
                .join('');
        }

        return str.charAt(0).toLowerCase() + str.slice(1);
    }

    _stripVbaComment(line) {
        let inString = false;
        for (let i = 0; i < line.length; i++) {
            if (line[i] === '"') inString = !inString;
            else if (line[i] === "'" && !inString) return line.substring(0, i);
        }
        return line;
    }
}
