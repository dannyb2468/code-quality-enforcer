import { BaseRule } from '../base-rule.js';
import { ruleRegistry } from '../rule-registry.js';
import { SEVERITY } from '../../core/severity.js';

/**
 * VBA-OPTION-EXPLICIT
 *
 * Enforces that every VBA module includes `Option Explicit` near the top.
 * Without Option Explicit, VBA silently creates new variables on misspelled
 * references, leading to hard-to-find bugs.
 *
 * The rule scans the first 5 non-empty, non-comment lines of the module.
 * If none of them contain `Option Explicit`, a violation is reported on line 1.
 *
 * Auto-fix inserts `Option Explicit` as the very first line of the module.
 */
export class VbaOptionExplicitRule extends BaseRule {
  constructor() {
    super({
      id: 'VBA-OPTION-EXPLICIT',
      name: 'Require Option Explicit',
      description:
        'Ensures every VBA module declares Option Explicit to enforce variable declaration.',
      category: 'best-practice',
      severity: SEVERITY.ERROR,
      language: 'vba',
    });
  }

  /**
   * Analyze the source for presence of Option Explicit.
   * @param {object} context - RuleContext with sourceCode, lines, helpers.
   * @returns {{ violations: Array, fixes?: Array }}
   */
  analyze(context) {
    const violations = [];
    const fixes = [];

    const hasOptionExplicit = this._checkOptionExplicit(context);

    if (!hasOptionExplicit) {
      violations.push({
        line: 1,
        column: 1,
        message:
          'Module is missing "Option Explicit". All VBA modules should declare Option Explicit to require explicit variable declarations.',
        suggestion:
          'Add "Option Explicit" at the top of the module before any declarations or code.',
      });

      fixes.push({
        type: 'insert-before',
        line: 1,
        text: 'Option Explicit',
        description: 'Insert Option Explicit as the first line of the module.',
      });
    }

    return { violations, fixes };
  }

  /**
   * Scan the first 5 meaningful (non-empty, non-comment) lines for
   * an `Option Explicit` statement.
   *
   * @param {object} context
   * @returns {boolean}
   * @private
   */
  _checkOptionExplicit(context) {
    let meaningfulLineCount = 0;

    for (let i = 1; i <= context.lineCount; i++) {
      const line = context.getLine(i);
      const trimmed = line.trim();

      // Skip empty lines
      if (trimmed === '') {
        continue;
      }

      // Skip comment lines (lines starting with ' or Rem)
      if (trimmed.startsWith("'") || /^Rem\s/i.test(trimmed)) {
        continue;
      }

      meaningfulLineCount++;

      // Check if this meaningful line is Option Explicit
      if (/^Option\s+Explicit\s*$/i.test(trimmed)) {
        return true;
      }

      // Only inspect the first 5 non-empty, non-comment lines
      if (meaningfulLineCount >= 5) {
        break;
      }
    }

    return false;
  }
}

// Self-register with the global rule registry
ruleRegistry.register(VbaOptionExplicitRule);
