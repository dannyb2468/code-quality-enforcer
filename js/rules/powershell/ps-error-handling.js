import { BaseRule } from '../base-rule.js';
import { ruleRegistry } from '../rule-registry.js';
import { SEVERITY } from '../../core/severity.js';

/**
 * PS-ERROR-HANDLING
 *
 * Ensures proper error handling practices in PowerShell code:
 * - Functions should contain try/catch blocks.
 * - Catch blocks should not be empty (or contain only comments).
 * - Bare catch blocks (catch without exception type) emit an INFO-level note.
 */
export class PsErrorHandlingRule extends BaseRule {
  constructor() {
    super({
      id: 'PS-ERROR-HANDLING',
      name: 'PowerShell Error Handling',
      description:
        'Functions should include try/catch blocks. Catch blocks should not be empty, ' +
        'and specifying exception types in catch blocks is recommended.',
      category: 'error-handling',
      severity: SEVERITY.WARNING,
      languages: ['powershell'],
      hasAutoFix: false,
    });
  }

  /**
   * Analyze PowerShell source for error handling issues.
   *
   * @param {object} context - RuleContext
   * @returns {Array<{line: number, column: number, message: string, suggestion?: string, severity?: string}>}
   */
  analyze(context) {
    const violations = [];

    this._checkFunctionsTryCatch(context, violations);
    this._checkEmptyCatchBlocks(context, violations);
    this._checkBareCatchBlocks(context, violations);

    return violations;
  }

  /**
   * Check that each function contains at least one try/catch block.
   */
  _checkFunctionsTryCatch(context, violations) {
    const functionRanges = context.functionRanges;

    if (!functionRanges || functionRanges.length === 0) return;

    for (const fn of functionRanges) {
      const body = fn.body || '';
      const hasTryCatch = /\btry\s*\{/i.test(body) && /\bcatch\b/i.test(body);

      if (!hasTryCatch) {
        violations.push({
          line: fn.startLine,
          column: 1,
          message:
            `Function '${fn.name}' does not contain a try/catch block for error handling.`,
          suggestion:
            'Wrap the function body in a try/catch block to handle potential errors gracefully. ' +
            'Consider using $ErrorActionPreference = "Stop" to catch non-terminating errors.',
        });
      }
    }
  }

  /**
   * Check for empty catch blocks — catch blocks whose body is empty or
   * contains only whitespace and comments.
   */
  _checkEmptyCatchBlocks(context, violations) {
    const lines = context.lines;
    const lineCount = context.lineCount;

    for (let i = 0; i < lineCount; i++) {
      const lineText = lines[i];
      const trimmed = lineText.trim();

      // Look for lines that start a catch block
      // Matches: catch {, catch [ExceptionType] {, catch { ... }
      if (!/\bcatch\b/i.test(trimmed)) continue;

      // Find the opening brace of the catch block
      const catchIndex = trimmed.search(/\bcatch\b/i);
      const afterCatch = trimmed.substring(catchIndex);
      const bracePos = afterCatch.indexOf('{');

      if (bracePos === -1) continue;

      // Gather the catch block body
      const catchBody = this._extractCatchBody(lines, i, lineText.indexOf('{', lineText.search(/\bcatch\b/i)));

      if (catchBody === null) continue;

      // Check if the body is empty or only comments/whitespace
      const bodyContent = catchBody.body;
      const strippedBody = bodyContent
        .replace(/#.*$/gm, '')       // Remove single-line comments
        .replace(/<#[\s\S]*?#>/g, '') // Remove block comments
        .trim();

      if (strippedBody.length === 0) {
        violations.push({
          line: i + 1, // 1-indexed
          column: trimmed.indexOf('catch') + 1,
          message: 'Empty catch block detected. Errors will be silently swallowed.',
          suggestion:
            'At minimum, log the error with Write-Error $_ or throw to re-raise. ' +
            'Empty catch blocks hide bugs and make debugging extremely difficult.',
        });
      }
    }
  }

  /**
   * Check for bare catch blocks (catch without specifying an exception type).
   * These are reported at INFO level since they are not always wrong but are
   * worth noting.
   */
  _checkBareCatchBlocks(context, violations) {
    // Match: catch { or catch  { (catch followed directly by brace, no [Type])
    const bareCatchPattern = /\bcatch\s*\{/i;
    const matches = context.findLines(bareCatchPattern);

    for (const match of matches) {
      const trimmed = match.line.trim();

      // Make sure it's truly bare — no exception type specified
      // A typed catch looks like: catch [System.Exception] {
      const typedCatchPattern = /\bcatch\s*\[/i;
      if (typedCatchPattern.test(trimmed)) continue;

      violations.push({
        line: match.lineNumber,
        column: match.line.search(/\bcatch\b/i) + 1,
        message:
          'Bare catch block without exception type catches all exceptions indiscriminately.',
        suggestion:
          'Consider specifying an exception type, e.g., catch [System.IO.IOException] { ... }. ' +
          'This enables more targeted error handling and prevents masking unexpected errors.',
        severity: SEVERITY.INFO,
      });
    }
  }

  /**
   * Extract the body of a catch block starting from the given line and brace position.
   *
   * @param {string[]} lines - All source lines (0-indexed)
   * @param {number} startLineIdx - 0-indexed line where catch begins
   * @param {number} braceCol - Column index of the opening { on the start line
   * @returns {{ body: string, endLine: number } | null}
   */
  _extractCatchBody(lines, startLineIdx, braceCol) {
    let depth = 0;
    let body = '';
    let foundOpen = false;

    for (let i = startLineIdx; i < lines.length; i++) {
      const line = lines[i];
      const startCol = i === startLineIdx ? braceCol : 0;

      for (let c = startCol; c < line.length; c++) {
        const ch = line[c];

        if (ch === '{') {
          if (foundOpen) {
            body += ch;
          }
          depth++;
          foundOpen = true;
        } else if (ch === '}') {
          depth--;
          if (depth === 0) {
            return { body, endLine: i };
          }
          body += ch;
        } else if (foundOpen) {
          body += ch;
        }
      }

      if (foundOpen) {
        body += '\n';
      }
    }

    return null;
  }
}

// Self-register with the rule registry
ruleRegistry.register(PsErrorHandlingRule);
