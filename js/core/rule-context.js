/**
 * rule-context.js
 * Provides a rich view over source code that rules can query during analysis.
 */

/**
 * RuleContext wraps the raw source code and exposes convenient helpers
 * for line-based searching, block detection, and function/sub range computation.
 *
 * Every rule's `analyze()` method receives a RuleContext instance.
 */
export class RuleContext {

    /**
     * @param {string} sourceCode  The complete source code as a string.
     * @param {string} language    "powershell" | "vba"
     */
    constructor(sourceCode, language) {
        /** @type {string} Raw source code. */
        this.sourceCode = sourceCode;

        /** @type {string} Target language identifier. */
        this.language = language;

        /** @type {string[]} Lines of source code (0-indexed internally). */
        this.lines = sourceCode.split(/\r?\n/);

        /** @type {number} Total number of lines. */
        this.lineCount = this.lines.length;

        /** @private Cached function/sub ranges (computed lazily). */
        this._functionRanges = null;
    }

    // -----------------------------------------------------------------------
    // Line helpers
    // -----------------------------------------------------------------------

    /**
     * Return the text of a single line.
     *
     * @param {number} lineNumber  1-indexed line number.
     * @returns {string | undefined}  The line text, or undefined if out of range.
     */
    getLine(lineNumber) {
        return this.lines[lineNumber - 1];
    }

    /**
     * Find all lines that match a regular expression.
     *
     * @param {RegExp} pattern  A RegExp to test against each line.
     * @returns {Array<{lineNumber: number, line: string, matches: RegExpMatchArray}>}
     *   Each entry contains the 1-indexed lineNumber, the full line text,
     *   and the match result from `String.prototype.match`.
     */
    findLines(pattern) {
        const results = [];
        for (let i = 0; i < this.lines.length; i++) {
            const line = this.lines[i];
            const matches = line.match(pattern);
            if (matches) {
                results.push({
                    lineNumber: i + 1,
                    line,
                    matches
                });
            }
        }
        return results;
    }

    // -----------------------------------------------------------------------
    // Block helpers
    // -----------------------------------------------------------------------

    /**
     * Find contiguous blocks delimited by a start pattern and an end pattern.
     *
     * @param {RegExp} startPattern  Pattern that marks the first line of a block.
     * @param {RegExp} endPattern    Pattern that marks the last line of a block.
     * @returns {Array<{startLine: number, endLine: number, lines: string[], content: string}>}
     *   Each block includes 1-indexed start/end lines, the array of lines, and
     *   the block content joined with newlines.
     */
    findBlocks(startPattern, endPattern) {
        const blocks = [];
        let inBlock = false;
        let startLine = -1;
        let blockLines = [];

        for (let i = 0; i < this.lines.length; i++) {
            const line = this.lines[i];

            if (!inBlock && startPattern.test(line)) {
                inBlock = true;
                startLine = i + 1;
                blockLines = [line];
            } else if (inBlock) {
                blockLines.push(line);
                if (endPattern.test(line)) {
                    blocks.push({
                        startLine,
                        endLine: i + 1,
                        lines: blockLines,
                        content: blockLines.join('\n')
                    });
                    inBlock = false;
                    blockLines = [];
                }
            }
        }

        return blocks;
    }

    // -----------------------------------------------------------------------
    // Function / Sub range detection (lazy)
    // -----------------------------------------------------------------------

    /**
     * Lazily computed array of function/sub boundaries in the source code.
     *
     * Each range has the shape:
     *   { name: string, startLine: number, endLine: number, body: string }
     *
     * - PowerShell: detects `function Name { ... }` using brace counting.
     * - VBA: detects `Sub Name() ... End Sub` and `Function Name() ... End Function`.
     *
     * @returns {Array<{name: string, startLine: number, endLine: number, body: string}>}
     */
    get functionRanges() {
        if (this._functionRanges === null) {
            this._functionRanges = this.language === 'powershell'
                ? this._computePowerShellFunctions()
                : this._computeVbaFunctions();
        }
        return this._functionRanges;
    }

    // -----------------------------------------------------------------------
    // Private: PowerShell function detection
    // -----------------------------------------------------------------------

    /**
     * Detect PowerShell function boundaries using brace counting.
     * Matches lines like: `function Verb-Noun {` or `function Verb-Noun` followed
     * by a `{` on the same or subsequent line.
     *
     * @private
     * @returns {Array<{name: string, startLine: number, endLine: number, body: string}>}
     */
    _computePowerShellFunctions() {
        const ranges = [];
        const funcStartRegex = /^\s*function\s+([\w-]+)/i;

        let i = 0;
        while (i < this.lines.length) {
            const line = this.lines[i];
            const match = line.match(funcStartRegex);

            if (match) {
                const name = match[1];
                const startLine = i + 1;

                // Find the opening brace (may be on the same line or the next few lines).
                let braceDepth = 0;
                let foundOpen = false;
                let j = i;

                // Scan forward to find the first '{'.
                while (j < this.lines.length) {
                    const scanLine = this.lines[j];
                    for (let c = 0; c < scanLine.length; c++) {
                        const ch = scanLine[c];
                        if (ch === '{') {
                            braceDepth++;
                            foundOpen = true;
                        } else if (ch === '}') {
                            braceDepth--;
                        }

                        if (foundOpen && braceDepth === 0) {
                            // Closing brace found -- function ends on this line.
                            const endLine = j + 1;
                            const bodyLines = this.lines.slice(i, j + 1);
                            ranges.push({
                                name,
                                startLine,
                                endLine,
                                body: bodyLines.join('\n')
                            });
                            i = j + 1;
                            // Break out of both loops.
                            j = this.lines.length;
                            break;
                        }
                    }
                    j++;
                }

                // If we never found a matching close, skip ahead.
                if (!foundOpen || braceDepth !== 0) {
                    i++;
                }
            } else {
                i++;
            }
        }

        return ranges;
    }

    // -----------------------------------------------------------------------
    // Private: VBA function/sub detection
    // -----------------------------------------------------------------------

    /**
     * Detect VBA Sub and Function boundaries using End Sub / End Function markers.
     *
     * @private
     * @returns {Array<{name: string, startLine: number, endLine: number, body: string}>}
     */
    _computeVbaFunctions() {
        const ranges = [];
        // Match: [Public|Private] [Static] Sub|Function Name(...)
        const funcStartRegex = /^\s*(?:Public\s+|Private\s+)?(?:Static\s+)?(?:Sub|Function)\s+([\w]+)\s*\(/i;
        const endSubRegex = /^\s*End\s+Sub\b/i;
        const endFunctionRegex = /^\s*End\s+Function\b/i;

        let i = 0;
        while (i < this.lines.length) {
            const line = this.lines[i];
            const match = line.match(funcStartRegex);

            if (match) {
                const name = match[1];
                const startLine = i + 1;
                const isSub = /\bSub\b/i.test(line);
                const endRegex = isSub ? endSubRegex : endFunctionRegex;

                // Scan forward for the matching End Sub / End Function.
                let j = i + 1;
                while (j < this.lines.length) {
                    if (endRegex.test(this.lines[j])) {
                        const endLine = j + 1;
                        const bodyLines = this.lines.slice(i, j + 1);
                        ranges.push({
                            name,
                            startLine,
                            endLine,
                            body: bodyLines.join('\n')
                        });
                        i = j + 1;
                        break;
                    }
                    j++;
                }

                // If we hit the end without finding a closer, move on.
                if (j >= this.lines.length) {
                    i++;
                }
            } else {
                i++;
            }
        }

        return ranges;
    }
}
