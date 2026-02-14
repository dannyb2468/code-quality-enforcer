import { BaseRule } from '../base-rule.js';
import { ruleRegistry } from '../rule-registry.js';
import { SEVERITY } from '../../core/severity.js';

/**
 * VBA-ERROR-HANDLING
 *
 * Ensures that every Sub and Function in a VBA module contains proper error
 * handling constructs:
 *
 *   1. Each procedure must have at least one `On Error GoTo <label>` or
 *      `On Error Resume Next` statement.
 *   2. If `On Error Resume Next` is used, there should be a corresponding
 *      `On Error GoTo 0` to re-enable default error behaviour.
 *   3. Procedures using `On Error GoTo <label>` should contain the matching
 *      error-handler label (e.g. `ErrHandler:`).
 *
 * The recommended pattern is:
 *
 *   Sub DoWork()
 *       On Error GoTo ErrHandler
 *       ' ... code ...
 *       Exit Sub
 *   ErrHandler:
 *       ' ... handle error ...
 *   End Sub
 *
 * No auto-fix is provided because error-handling strategy is context-dependent.
 */
export class VbaErrorHandlingRule extends BaseRule {
  constructor() {
    super({
      id: 'VBA-ERROR-HANDLING',
      name: 'Require Error Handling in Procedures',
      description:
        'Checks that every Sub/Function contains proper On Error handling and corresponding handler labels.',
      category: 'error-handling',
      severity: SEVERITY.WARNING,
      language: 'vba',
    });
  }

  /**
   * @param {object} context - RuleContext
   * @returns {{ violations: Array }}
   */
  analyze(context) {
    const violations = [];

    if (!context.functionRanges || context.functionRanges.length === 0) {
      return { violations };
    }

    for (const proc of context.functionRanges) {
      this._checkProcedure(proc, context, violations);
    }

    return { violations };
  }

  /**
   * Inspect a single procedure body for error-handling patterns.
   *
   * @param {object} proc - { name, startLine, endLine, body }
   * @param {object} context
   * @param {Array}  violations - mutated in place
   * @private
   */
  _checkProcedure(proc, context, violations) {
    const body = proc.body;

    // --- Patterns -----------------------------------------------------------
    const onErrorGoToLabelRe = /On\s+Error\s+GoTo\s+(\w+)/gi;
    const onErrorResumeNextRe = /On\s+Error\s+Resume\s+Next/gi;
    const onErrorGoToZeroRe = /On\s+Error\s+GoTo\s+0/gi;

    const hasGoToLabel = onErrorGoToLabelRe.test(body);
    const hasResumeNext = onErrorResumeNextRe.test(body);
    const hasGoToZero = onErrorGoToZeroRe.test(body);

    // 1. No error handling at all
    if (!hasGoToLabel && !hasResumeNext) {
      violations.push({
        line: proc.startLine,
        column: 1,
        message: `Procedure "${proc.name}" has no error handling. Add an "On Error GoTo <label>" or "On Error Resume Next" statement.`,
        suggestion:
          `Add "On Error GoTo ErrHandler" at the beginning of "${proc.name}", ` +
          `an "Exit Sub/Function" before the handler, and an "ErrHandler:" label with error-handling code.`,
      });
      return; // no point checking further
    }

    // 2. On Error Resume Next without On Error GoTo 0
    if (hasResumeNext && !hasGoToZero) {
      // Find the exact line(s) with Resume Next for accurate reporting
      for (let lineNum = proc.startLine; lineNum <= proc.endLine; lineNum++) {
        const lineText = context.getLine(lineNum);
        if (/On\s+Error\s+Resume\s+Next/i.test(lineText)) {
          violations.push({
            line: lineNum,
            column: lineText.search(/On\s+Error/i) + 1,
            message:
              `"On Error Resume Next" in "${proc.name}" is not followed by "On Error GoTo 0" to re-enable error propagation.`,
            suggestion:
              'Add "On Error GoTo 0" after the guarded statements to restore normal error handling.',
          });
        }
      }
    }

    // 3. On Error GoTo <label> — verify the label exists in the procedure body
    // Reset the regex since we already consumed it above
    const goToMatches = [...body.matchAll(/On\s+Error\s+GoTo\s+(\w+)/gi)];

    for (const match of goToMatches) {
      const targetLabel = match[1];

      // Skip "On Error GoTo 0" — that is not a label reference
      if (targetLabel === '0') {
        continue;
      }

      // A label in VBA looks like `ErrHandler:` at the start of a line
      const labelRe = new RegExp(`^\\s*${targetLabel}\\s*:`, 'mi');

      if (!labelRe.test(body)) {
        // Find the line containing the On Error GoTo for accurate reporting
        const errorLine = this._findOnErrorLine(context, proc, targetLabel);

        violations.push({
          line: errorLine,
          column: 1,
          message:
            `Procedure "${proc.name}" references error-handler label "${targetLabel}" but no corresponding "${targetLabel}:" label was found.`,
          suggestion:
            `Add a "${targetLabel}:" label inside "${proc.name}" before the End Sub/Function, preceded by an Exit Sub/Function statement.`,
        });
      }
    }
  }

  /**
   * Locate the line number of `On Error GoTo <label>` inside a procedure.
   *
   * @param {object} context
   * @param {object} proc
   * @param {string} label
   * @returns {number}
   * @private
   */
  _findOnErrorLine(context, proc, label) {
    const re = new RegExp(`On\\s+Error\\s+GoTo\\s+${label}`, 'i');
    for (let lineNum = proc.startLine; lineNum <= proc.endLine; lineNum++) {
      if (re.test(context.getLine(lineNum))) {
        return lineNum;
      }
    }
    return proc.startLine;
  }
}

// Self-register with the global rule registry
ruleRegistry.register(VbaErrorHandlingRule);
