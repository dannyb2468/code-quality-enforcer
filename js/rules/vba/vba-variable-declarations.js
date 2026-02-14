import { BaseRule } from '../base-rule.js';
import { ruleRegistry } from '../rule-registry.js';
import { SEVERITY } from '../../core/severity.js';

/**
 * VBA-VARIABLE-DECLARATIONS
 *
 * Enforces best practices around VBA `Dim` variable declarations:
 *
 *   1. Every `Dim` should include an `As <Type>` clause. Without one the
 *      variable silently becomes Variant, which hurts performance and
 *      type-safety.
 *
 *   2. Multiple variables declared on a single `Dim` line are flagged.
 *      In VBA, `Dim x, y, z As Integer` only types `z` as Integer — `x`
 *      and `y` become Variant. This is a very common VBA mistake.
 *
 *   3. Explicit `As Variant` declarations are flagged as informational so
 *      developers can confirm the usage is intentional versus an oversight.
 *
 * No auto-fix is provided — the correct split depends on intended types.
 */
export class VbaVariableDeclarationsRule extends BaseRule {
  constructor() {
    super({
      id: 'VBA-VARIABLE-DECLARATIONS',
      name: 'Variable Declaration Best Practices',
      description:
        'Checks for missing As clauses, multi-variable Dim lines, and implicit/explicit Variant usage.',
      category: 'best-practice',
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

    const dimLines = context.findLines(/^\s*Dim\s+/i);

    for (const { lineNumber, line } of dimLines) {
      const codePart = this._stripComment(line);

      // Extract everything after the Dim keyword
      const dimMatch = codePart.match(/\bDim\s+(.*)/i);
      if (!dimMatch) continue;

      const declarationBody = dimMatch[1].trim();

      // Split on commas to identify individual variable segments
      const segments = this._splitDeclarations(declarationBody);

      // --- Check 1: Multiple declarations on one line -------------------------
      if (segments.length > 1) {
        this._checkMultiDeclaration(segments, lineNumber, line, violations);
      }

      // --- Check 2 & 3: Missing As clause / explicit Variant ------------------
      for (const segment of segments) {
        const trimmed = segment.trim();
        if (trimmed === '') continue;

        const asMatch = trimmed.match(/^(\w+)\s+As\s+(\w+)/i);

        if (!asMatch) {
          // No `As` clause — implicit Variant
          const varNameMatch = trimmed.match(/^(\w+)/);
          if (varNameMatch) {
            violations.push({
              line: lineNumber,
              column: line.indexOf(varNameMatch[1]) + 1,
              message:
                `Variable "${varNameMatch[1]}" has no type declaration and will default to Variant.`,
              suggestion:
                `Add an explicit type: "Dim ${varNameMatch[1]} As <Type>".`,
            });
          }
        } else {
          const varName = asMatch[1];
          const typeName = asMatch[2];

          // Explicit Variant — informational flag
          if (typeName.toLowerCase() === 'variant') {
            violations.push({
              line: lineNumber,
              column: line.indexOf(varName) + 1,
              message:
                `Variable "${varName}" is explicitly declared As Variant. Confirm this is intentional rather than a missing type.`,
              suggestion:
                'If a specific type is known, declare it (e.g. As String, As Long) for better performance and type safety.',
            });
          }
        }
      }
    }

    return { violations };
  }

  // ---------------------------------------------------------------------------
  // Multi-declaration check
  // ---------------------------------------------------------------------------

  /**
   * When a Dim line declares multiple variables separated by commas, VBA only
   * applies the `As <Type>` to the last variable. All preceding variables
   * become Variant. This is a common source of bugs.
   *
   * @param {Array<string>} segments
   * @param {number}  lineNumber
   * @param {string}  line
   * @param {Array}   violations
   * @private
   */
  _checkMultiDeclaration(segments, lineNumber, line, violations) {
    // Determine the type from the last segment (if any)
    const lastSegment = segments[segments.length - 1].trim();
    const lastAsMatch = lastSegment.match(/^(\w+)\s+As\s+(\w+)/i);
    const lastType = lastAsMatch ? lastAsMatch[2] : null;

    // Build the suggestion string for splitting
    const suggestedParts = [];

    for (const segment of segments) {
      const trimmed = segment.trim();
      const asMatch = trimmed.match(/^(\w+)\s+As\s+(\w+)/i);

      if (asMatch) {
        suggestedParts.push(`Dim ${asMatch[1]} As ${asMatch[2]}`);
      } else {
        const varNameMatch = trimmed.match(/^(\w+)/);
        if (varNameMatch) {
          // Suggest the last segment's type if available, otherwise leave blank
          const suggestedType = lastType || '<Type>';
          suggestedParts.push(`Dim ${varNameMatch[1]} As ${suggestedType}`);
        }
      }
    }

    // Check how many segments lack their own As clause
    const untypedSegments = segments.filter(s => {
      const trimmed = s.trim();
      return !(/\bAs\s+\w+/i.test(trimmed));
    });

    if (untypedSegments.length > 0 || segments.length > 1) {
      violations.push({
        line: lineNumber,
        column: 1,
        message:
          `Multiple variables declared on a single Dim statement. In VBA, only the last variable receives the type — the rest default to Variant.`,
        suggestion:
          `Split into separate declarations: ${suggestedParts.join('; ')}.`,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /**
   * Split the declaration body on commas that are not inside parentheses
   * (to handle array declarations like `Dim arr(10) As Long, x As Long`).
   *
   * @param {string} body
   * @returns {string[]}
   * @private
   */
  _splitDeclarations(body) {
    const parts = [];
    let current = '';
    let depth = 0;

    for (const ch of body) {
      if (ch === '(') {
        depth++;
        current += ch;
      } else if (ch === ')') {
        depth--;
        current += ch;
      } else if (ch === ',' && depth === 0) {
        parts.push(current);
        current = '';
      } else {
        current += ch;
      }
    }

    if (current.trim() !== '') {
      parts.push(current);
    }

    return parts;
  }

  /**
   * Remove an inline VBA comment (everything after an unquoted apostrophe).
   *
   * @param {string} line
   * @returns {string}
   * @private
   */
  _stripComment(line) {
    let inString = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inString = !inString;
      } else if (ch === "'" && !inString) {
        return line.substring(0, i);
      }
    }
    return line;
  }
}

// Self-register with the global rule registry
ruleRegistry.register(VbaVariableDeclarationsRule);
