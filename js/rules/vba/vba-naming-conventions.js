import { BaseRule } from '../base-rule.js';
import { ruleRegistry } from '../rule-registry.js';
import { SEVERITY } from '../../core/severity.js';
import { HUNGARIAN_PREFIXES } from '../../data/vba-hungarian-prefixes.js';

/**
 * VBA-NAMING-CONVENTION
 *
 * Enforces consistent naming conventions in VBA code:
 *
 *   1. Dim declarations — if a variable uses a Hungarian prefix (str, int,
 *      lng, bln, dbl, …), the prefix must match the declared As-type.
 *      For example `Dim strName As String` is valid, but
 *      `Dim strName As Integer` is flagged because "str" implies String.
 *
 *   2. Dim declarations without an `As` clause are flagged because the
 *      variable will implicitly be Variant.
 *
 *   3. Sub/Function names must be PascalCase (first letter uppercase, no
 *      underscores except in event handlers like `Worksheet_Change`).
 *
 *   4. Local variable names must use camelCase (e.g., `resultCount`,
 *      `strUserName`). Variables starting with an uppercase letter that
 *      are not module-level constants are flagged. Hungarian-prefixed
 *      variables must have a lowercase prefix followed by an uppercase
 *      body letter (e.g., `strName`, not `StrName` or `STRNAME`).
 *
 * No auto-fix is provided.
 */
export class VbaNamingConventionRule extends BaseRule {
  constructor() {
    super({
      id: 'VBA-NAMING-CONVENTION',
      name: 'VBA Naming Conventions',
      description:
        'Checks Hungarian-prefix consistency, missing type declarations, and PascalCase procedure names.',
      category: 'naming',
      severity: SEVERITY.INFO,
      language: 'vba',
    });

    // Build a quick-lookup map: lowercase prefix -> expected VBA type(s)
    this._prefixMap = new Map();
    for (const [prefix, typeStr] of Object.entries(HUNGARIAN_PREFIXES)) {
      const typeName = typeStr.replace(/\s*\(.*\)/, '').trim().toLowerCase();
      this._prefixMap.set(prefix.toLowerCase(), [typeName]);
    }
  }

  /**
   * @param {object} context - RuleContext
   * @returns {{ violations: Array }}
   */
  analyze(context) {
    const violations = [];

    this._checkDimDeclarations(context, violations);
    this._checkProcedureNames(context, violations);
    this._checkVariableCamelCase(context, violations);

    return { violations };
  }

  // ---------------------------------------------------------------------------
  // Dim declaration checks
  // ---------------------------------------------------------------------------

  /**
   * Scan every line that contains a `Dim` statement for naming issues.
   *
   * @param {object} context
   * @param {Array}  violations
   * @private
   */
  _checkDimDeclarations(context, violations) {
    // Matches: Dim varName As Type  -or-  Dim varName
    // We capture each variable token on Dim lines.
    const dimLineMatches = context.findLines(/^\s*Dim\s+/i);

    for (const { lineNumber, line } of dimLineMatches) {
      // Strip inline comments before parsing
      const codePart = this._stripComment(line);

      // Extract the portion after `Dim `
      const dimIndex = codePart.search(/\bDim\s+/i);
      if (dimIndex === -1) continue;

      const afterDim = codePart.substring(dimIndex + codePart.match(/\bDim\s+/i)[0].length);

      // Split on commas to handle `Dim a, b, c As Integer`
      const segments = afterDim.split(',');

      for (const segment of segments) {
        const trimmed = segment.trim();
        if (trimmed === '') continue;

        // Try to parse `varName As Type`
        const asMatch = trimmed.match(/^(\w+)\s+As\s+(\w+)/i);

        if (asMatch) {
          const varName = asMatch[1];
          const declaredType = asMatch[2];

          this._checkHungarianPrefix(varName, declaredType, lineNumber, line, violations);
        } else {
          // No `As` clause at all — variable is implicitly Variant
          const varNameMatch = trimmed.match(/^(\w+)/);
          if (varNameMatch) {
            const varName = varNameMatch[1];
            violations.push({
              line: lineNumber,
              column: line.indexOf(varName) + 1,
              message:
                `Variable "${varName}" is declared without an "As <Type>" clause and will default to Variant.`,
              suggestion:
                `Add an explicit type: "Dim ${varName} As <Type>".`,
            });
          }
        }
      }
    }
  }

  /**
   * If the variable name starts with a known Hungarian prefix, verify that
   * the declared type matches.
   *
   * @param {string} varName
   * @param {string} declaredType
   * @param {number} lineNumber
   * @param {string} line
   * @param {Array}  violations
   * @private
   */
  _checkHungarianPrefix(varName, declaredType, lineNumber, line, violations) {
    // Iterate prefixes longest-first so `lng` matches before `l`
    const sortedPrefixes = [...this._prefixMap.keys()].sort((a, b) => b.length - a.length);

    for (const prefix of sortedPrefixes) {
      if (varName.toLowerCase().startsWith(prefix)) {
        // Ensure the character after the prefix is uppercase (true Hungarian)
        const charAfter = varName.charAt(prefix.length);
        if (charAfter === '' || charAfter !== charAfter.toUpperCase() || charAfter === charAfter.toLowerCase()) {
          // Not actually a Hungarian-prefixed name — skip
          break;
        }

        const expectedTypes = this._prefixMap.get(prefix);
        if (!expectedTypes.includes(declaredType.toLowerCase())) {
          violations.push({
            line: lineNumber,
            column: line.indexOf(varName) + 1,
            message:
              `Variable "${varName}" uses Hungarian prefix "${prefix}" which implies type ` +
              `"${expectedTypes.join('/')}" but is declared As ${declaredType}.`,
            suggestion:
              `Rename the variable to match its type, or change the type to match the prefix.`,
          });
        }

        // Only check the first (longest) matching prefix
        break;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Sub / Function naming checks
  // ---------------------------------------------------------------------------

  /**
   * Verify that Sub and Function names use PascalCase.
   *
   * Event handlers (e.g. `Worksheet_Change`) are exempted from the no-underscore
   * rule, but each segment around the underscore must still start with an
   * uppercase letter.
   *
   * @param {object} context
   * @param {Array}  violations
   * @private
   */
  _checkProcedureNames(context, violations) {
    if (!context.functionRanges) return;

    for (const proc of context.functionRanges) {
      const name = proc.name;

      // PascalCase: first letter must be uppercase
      if (name.charAt(0) !== name.charAt(0).toUpperCase()) {
        violations.push({
          line: proc.startLine,
          column: 1,
          message:
            `Procedure "${name}" does not follow PascalCase naming. The first letter should be uppercase.`,
          suggestion:
            `Rename to "${name.charAt(0).toUpperCase() + name.slice(1)}".`,
        });
        continue;
      }

      // Check each segment separated by underscores starts uppercase
      // (allows event handlers like Worksheet_Change)
      const segments = name.split('_');
      for (const segment of segments) {
        if (segment.length === 0) continue;
        if (segment.charAt(0) !== segment.charAt(0).toUpperCase()) {
          violations.push({
            line: proc.startLine,
            column: 1,
            message:
              `Procedure "${name}" contains segment "${segment}" that does not start with an uppercase letter.`,
            suggestion:
              `Rename the segment to start with an uppercase letter (PascalCase).`,
          });
          break;
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // camelCase variable checks
  // ---------------------------------------------------------------------------

  /**
   * Check that local variable names use camelCase.
   *
   * Variables declared with `Dim` should start with a lowercase letter.
   * If a Hungarian prefix is used, the prefix is lowercase and the body
   * starts uppercase (e.g., strName, intCount) — this IS camelCase.
   *
   * We flag:
   *   - `Dim ResultCount As Long`  → should be `resultCount`
   *   - `Dim MyVar As String`      → should be `myVar`
   *   - `Dim TOTAL_COUNT As Long`  → should be `totalCount`
   *
   * We do NOT flag:
   *   - `Dim strName As String`    → already camelCase (Hungarian prefix)
   *   - `Dim x As Integer`         → single-letter is fine
   *   - `Const MAX_SIZE = 100`     → constants use UPPER_SNAKE by convention
   *
   * @param {object} context
   * @param {Array}  violations
   * @private
   */
  _checkVariableCamelCase(context, violations) {
    const dimLines = context.findLines(/^\s*(Dim|Private|Public)\s+/i);
    const reported = new Set();

    for (const { lineNumber, line } of dimLines) {
      const codePart = this._stripComment(line);
      const trimmedCode = codePart.trim();

      // Skip Const declarations — these typically use UPPER_SNAKE_CASE
      if (/\bConst\b/i.test(trimmedCode)) continue;

      // Skip module-level Public/Private declarations that are properties
      // (e.g., Public Property ..., Private Sub ..., etc.)
      if (/^\s*(Public|Private|Friend)\s+(Sub|Function|Property|Const|Enum|Type)\b/i.test(trimmedCode)) continue;

      // Extract the portion after Dim / Private / Public
      const declMatch = codePart.match(/\b(?:Dim|Private|Public)\s+(.*)/i);
      if (!declMatch) continue;

      const afterKeyword = declMatch[1].trim();
      const segments = afterKeyword.split(',');

      for (const segment of segments) {
        const trimmed = segment.trim();
        if (trimmed === '') continue;

        // Extract variable name (first word)
        const varNameMatch = trimmed.match(/^(\w+)/);
        if (!varNameMatch) continue;

        const varName = varNameMatch[1];

        // Skip single-letter variables
        if (varName.length <= 1) continue;

        // Skip if already reported
        if (reported.has(varName)) continue;

        // Check if it's camelCase
        if (!this._isVbaCamelCase(varName)) {
          const expected = this._toVbaCamelCase(varName);
          reported.add(varName);

          violations.push({
            line: lineNumber,
            column: line.indexOf(varName) + 1,
            message:
              `Variable "${varName}" should use camelCase naming (e.g., "${expected}").`,
            suggestion:
              `Rename to "${expected}".`,
          });
        }
      }
    }
  }

  /**
   * Check if a VBA variable name is camelCase.
   * Accepts Hungarian-prefixed names like `strName` (lowercase prefix + uppercase body).
   * Accepts plain camelCase like `resultCount`.
   *
   * @param {string} name
   * @returns {boolean}
   * @private
   */
  _isVbaCamelCase(name) {
    if (!name || name.length === 0) return false;
    // Must start with a lowercase letter
    if (name.charAt(0) !== name.charAt(0).toLowerCase() || !/[a-z]/.test(name.charAt(0))) {
      return false;
    }
    // Must not contain underscores (except in ALL_CAPS which is already filtered)
    if (name.includes('_')) return false;
    // Basic camelCase pattern: starts lowercase, rest is alphanumeric
    return /^[a-z][a-zA-Z0-9]*$/.test(name);
  }

  /**
   * Convert a VBA variable name to camelCase.
   *
   * @param {string} name
   * @returns {string}
   * @private
   */
  _toVbaCamelCase(name) {
    if (!name || name.length === 0) return name;

    // Handle UPPER_SNAKE_CASE: TOTAL_COUNT → totalCount
    if (/^[A-Z][A-Z0-9_]*$/.test(name)) {
      return name
        .toLowerCase()
        .split('_')
        .filter(p => p.length > 0)
        .map((p, i) => i === 0 ? p : p.charAt(0).toUpperCase() + p.slice(1))
        .join('');
    }

    // Handle snake_case: my_var → myVar
    if (name.includes('_')) {
      return name
        .split('_')
        .filter(p => p.length > 0)
        .map((p, i) => i === 0
          ? p.charAt(0).toLowerCase() + p.slice(1)
          : p.charAt(0).toUpperCase() + p.slice(1))
        .join('');
    }

    // Handle PascalCase: ResultCount → resultCount
    return name.charAt(0).toLowerCase() + name.slice(1);
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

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
ruleRegistry.register(VbaNamingConventionRule);
