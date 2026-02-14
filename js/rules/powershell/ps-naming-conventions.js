import { BaseRule } from '../base-rule.js';
import { ruleRegistry } from '../rule-registry.js';
import { SEVERITY } from '../../core/severity.js';

/**
 * PS-NAMING-CONVENTION
 *
 * Enforces naming conventions for PowerShell:
 *
 *   1. Function names — PascalCase on both sides of the hyphen
 *      (e.g., Get-ChildItem, not get-childItem).
 *
 *   2. Parameter names (inside param blocks) — PascalCase with $ prefix
 *      (e.g., $ComputerName, not $computerName).
 *
 *   3. Local variables (outside param blocks) — camelCase with $ prefix
 *      (e.g., $resultCount, not $ResultCount or $result_count).
 *      Automatic/preference variables ($_, $true, $PSScriptRoot, etc.)
 *      are exempt.
 */
export class PsNamingConventionRule extends BaseRule {
  constructor() {
    super({
      id: 'PS-NAMING-CONVENTION',
      name: 'PowerShell Naming Conventions',
      description:
        'Function names must use PascalCase Verb-Noun format, parameter ' +
        'names must be PascalCase, and local variables must use camelCase.',
      category: 'naming',
      severity: SEVERITY.WARNING,
      languages: ['powershell'],
      hasAutoFix: true,
    });

    // Well-known automatic / preference variables that should NOT be flagged
    this._skipVars = new Set([
      'true', 'false', 'null', '_',
      'psscriptroot', 'pscmdlet', 'psboundparameters', 'pscommandpath',
      'psversiontable', 'psculture', 'psuiculture', 'pshome',
      'error', 'host', 'pid', 'profile', 'stacktrace',
      'input', 'args', 'myinvocation', 'executioncontext',
      'lastexitcode', 'matches', 'ofs', 'foreach', 'switch',
      'env', 'global', 'local', 'private', 'script', 'using', 'workflow',
    ]);
  }

  /**
   * Convert a string segment to PascalCase.
   * @param {string} str
   * @returns {string}
   */
  _toPascalCase(str) {
    if (!str || str.length === 0) return str;
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  /**
   * Check if a string segment is PascalCase (starts with uppercase letter).
   * @param {string} str
   * @returns {boolean}
   */
  _isPascalCase(str) {
    if (!str || str.length === 0) return false;
    return /^[A-Z][a-zA-Z0-9]*$/.test(str);
  }

  /**
   * Check if a string is camelCase (starts with lowercase, no underscores).
   * @param {string} str
   * @returns {boolean}
   */
  _isCamelCase(str) {
    if (!str || str.length === 0) return false;
    return /^[a-z][a-zA-Z0-9]*$/.test(str);
  }

  /**
   * Convert a string to camelCase.
   * Handles PascalCase → camelCase, snake_case → camelCase, etc.
   * @param {string} str
   * @returns {string}
   */
  _toCamelCase(str) {
    if (!str || str.length === 0) return str;
    // Handle snake_case: split on underscores, PascalCase each part, then camelCase the first
    if (str.includes('_')) {
      const parts = str.split('_').filter(p => p.length > 0);
      return parts
        .map((p, i) => i === 0
          ? p.charAt(0).toLowerCase() + p.slice(1)
          : p.charAt(0).toUpperCase() + p.slice(1))
        .join('');
    }
    // Simple PascalCase → camelCase: lowercase the first letter
    return str.charAt(0).toLowerCase() + str.slice(1);
  }

  /**
   * Analyze PowerShell source for naming convention violations.
   *
   * @param {object} context - RuleContext
   * @returns {Array<{line: number, column: number, message: string, suggestion?: string, fix?: object}>}
   */
  analyze(context) {
    const violations = [];

    this._checkFunctionNames(context, violations);
    this._checkParameterNames(context, violations);
    this._checkLocalVariables(context, violations);

    return violations;
  }

  /**
   * Check that function names follow PascalCase Verb-Noun convention.
   */
  _checkFunctionNames(context, violations) {
    const functionPattern = /\bfunction\s+([\w]+-[\w]+)/i;
    const matches = context.findLines(functionPattern);

    for (const match of matches) {
      const fullName = match.matches[1];
      const dashIndex = fullName.indexOf('-');

      if (dashIndex === -1) continue;

      const verb = fullName.substring(0, dashIndex);
      const noun = fullName.substring(dashIndex + 1);

      const expectedVerb = this._toPascalCase(verb);
      const expectedNoun = this._toPascalCase(noun);
      const expectedName = `${expectedVerb}-${expectedNoun}`;

      if (fullName !== expectedName) {
        const column = match.line.indexOf(fullName) + 1;

        violations.push({
          line: match.lineNumber,
          column,
          message:
            `Function name '${fullName}' does not follow PascalCase convention.`,
          suggestion: `Rename to '${expectedName}'.`,
          fix: {
            type: 'replace',
            line: match.lineNumber,
            column,
            oldText: fullName,
            newText: expectedName,
          },
        });
      }
    }
  }

  /**
   * Check that parameter names in param() blocks use PascalCase with $ prefix.
   */
  _checkParameterNames(context, violations) {
    // Match parameter declarations inside param blocks.
    // Parameters can appear as:
    //   $parameterName
    //   [type]$parameterName
    //   [Parameter(...)]  (attribute on prior line, variable on next)
    //
    // We look for lines containing $VariableName within param blocks.
    const paramVarPattern = /\$([a-zA-Z_][a-zA-Z0-9_]*)/g;

    let insideParamBlock = false;
    let braceDepth = 0;

    for (let i = 1; i <= context.lineCount; i++) {
      const line = context.getLine(i);
      const trimmed = line.trim();

      // Detect entry into a param block
      if (/\bparam\s*\(/i.test(trimmed)) {
        insideParamBlock = true;
        braceDepth = 0;
        // Count opening parens on this line
        for (const ch of trimmed) {
          if (ch === '(') braceDepth++;
          if (ch === ')') braceDepth--;
        }
        if (braceDepth <= 0) {
          // param() closed on same line — still check this line
          this._checkParamLineVariables(line, i, paramVarPattern, violations);
          insideParamBlock = false;
          continue;
        }
        this._checkParamLineVariables(line, i, paramVarPattern, violations);
        continue;
      }

      if (insideParamBlock) {
        for (const ch of trimmed) {
          if (ch === '(') braceDepth++;
          if (ch === ')') braceDepth--;
        }

        this._checkParamLineVariables(line, i, paramVarPattern, violations);

        if (braceDepth <= 0) {
          insideParamBlock = false;
        }
      }
    }
  }

  /**
   * Check all $Variable occurrences on a single line inside a param block.
   */
  _checkParamLineVariables(line, lineNumber, pattern, violations) {
    // Skip comment lines
    const trimmed = line.trim();
    if (trimmed.startsWith('#') || trimmed.startsWith('<#')) return;

    // Skip attribute-only lines like [Parameter(Mandatory=$true)]
    // We still want to pick up variable declarations on attribute lines
    // that also declare the parameter.

    let regexMatch;
    pattern.lastIndex = 0;

    while ((regexMatch = pattern.exec(line)) !== null) {
      const varName = regexMatch[1];

      // Skip common automatic/preference variables that are lowercase by convention
      const skipVars = ['true', 'false', 'null', 'psscriptroot', 'pscmdlet', '_'];
      if (skipVars.includes(varName.toLowerCase())) continue;

      // Skip if it appears inside an attribute like [Parameter(Mandatory=$true)]
      const beforeVar = line.substring(0, regexMatch.index);
      if (/=\s*$/.test(beforeVar)) continue;

      if (!this._isPascalCase(varName)) {
        const expectedName = this._toPascalCase(varName);
        const column = regexMatch.index + 1; // +1 for 1-indexed, points to $

        violations.push({
          line: lineNumber,
          column,
          message:
            `Parameter '$${varName}' does not follow PascalCase convention.`,
          suggestion: `Rename to '$${expectedName}'.`,
          fix: {
            type: 'replace',
            line: lineNumber,
            column: column + 1, // column of the name after $
            oldText: `$${varName}`,
            newText: `$${expectedName}`,
          },
        });
      }
    }
  }
  // ---------------------------------------------------------------------------
  // Local variable camelCase checks
  // ---------------------------------------------------------------------------

  /**
   * Check that local variable assignments outside param blocks use camelCase.
   *
   * Scans for `$varName = ...` assignment patterns. Variables inside param()
   * blocks are handled separately by _checkParameterNames (PascalCase).
   *
   * @param {object} context
   * @param {Array}  violations
   * @private
   */
  _checkLocalVariables(context, violations) {
    // Track which lines are inside param blocks so we skip them
    const paramLineSet = this._getParamBlockLines(context);

    // Track already-reported variable names to avoid duplicates
    const reported = new Set();

    // Match $variable on assignment lines:  $foo = ..., $bar += ..., [type]$baz = ...
    const assignPattern = /\$([a-zA-Z_][a-zA-Z0-9_]*)\s*[+\-\*\/]?=/g;
    // Also catch foreach variable:  foreach ($item in $collection)
    const foreachPattern = /\bforeach\s*\(\s*\$([a-zA-Z_][a-zA-Z0-9_]*)\s+in\b/gi;
    // Also catch for loop variable:  for ($i = 0; ...)
    const forPattern = /\bfor\s*\(\s*\$([a-zA-Z_][a-zA-Z0-9_]*)\s*=/gi;

    for (let i = 1; i <= context.lineCount; i++) {
      if (paramLineSet.has(i)) continue;

      const line = context.getLine(i);
      const trimmed = line.trim();

      // Skip comment lines
      if (trimmed.startsWith('#') || trimmed.startsWith('<#')) continue;

      // Check each pattern
      for (const pattern of [assignPattern, foreachPattern, forPattern]) {
        pattern.lastIndex = 0;
        let match;
        while ((match = pattern.exec(line)) !== null) {
          const varName = match[1];
          const varLower = varName.toLowerCase();

          // Skip automatic/preference variables
          if (this._skipVars.has(varLower)) continue;

          // Skip single-letter variables ($i, $x, $j) — common loop vars
          if (varName.length === 1) continue;

          // Skip if already reported
          if (reported.has(varLower)) continue;

          if (!this._isCamelCase(varName)) {
            const expectedName = this._toCamelCase(varName);
            const column = match.index + 1;
            reported.add(varLower);

            violations.push({
              line: i,
              column,
              message:
                `Local variable '$${varName}' should use camelCase.`,
              suggestion: `Rename to '$${expectedName}'.`,
              fix: {
                type: 'replace',
                line: i,
                column: column + 1,
                oldText: `$${varName}`,
                newText: `$${expectedName}`,
              },
            });
          }
        }
      }
    }
  }

  /**
   * Build a Set of line numbers that fall inside param() blocks.
   * @param {object} context
   * @returns {Set<number>}
   * @private
   */
  _getParamBlockLines(context) {
    const paramLines = new Set();
    let insideParamBlock = false;
    let depth = 0;

    for (let i = 1; i <= context.lineCount; i++) {
      const line = context.getLine(i);
      const trimmed = line.trim();

      if (/\bparam\s*\(/i.test(trimmed)) {
        insideParamBlock = true;
        depth = 0;
        for (const ch of trimmed) {
          if (ch === '(') depth++;
          if (ch === ')') depth--;
        }
        paramLines.add(i);
        if (depth <= 0) insideParamBlock = false;
        continue;
      }

      if (insideParamBlock) {
        paramLines.add(i);
        for (const ch of trimmed) {
          if (ch === '(') depth++;
          if (ch === ')') depth--;
        }
        if (depth <= 0) insideParamBlock = false;
      }
    }

    return paramLines;
  }
}

// Self-register with the rule registry
ruleRegistry.register(PsNamingConventionRule);
