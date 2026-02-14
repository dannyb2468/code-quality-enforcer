import { BaseRule } from '../base-rule.js';
import { ruleRegistry } from '../rule-registry.js';
import { SEVERITY } from '../../core/severity.js';

/**
 * PS-PARAMETER-BLOCK
 *
 * Ensures PowerShell functions follow best practices by including:
 * - [CmdletBinding()] attribute for advanced function capabilities
 * - param() block for structured parameter declaration
 *
 * Functions with [CmdletBinding()] gain access to common parameters like
 * -Verbose, -Debug, -ErrorAction, etc., and enable pipeline support.
 */
export class PsParameterBlockRule extends BaseRule {
  constructor() {
    super({
      id: 'PS-PARAMETER-BLOCK',
      name: 'PowerShell Parameter Block',
      description:
        'Functions should include [CmdletBinding()] attribute and a param() block ' +
        'to declare parameters formally and enable advanced function features.',
      category: 'best-practice',
      severity: SEVERITY.INFO,
      languages: ['powershell'],
      hasAutoFix: true,
    });
  }

  /**
   * Analyze PowerShell source for missing [CmdletBinding()] and param() blocks.
   *
   * @param {object} context - RuleContext
   * @returns {Array<{line: number, column: number, message: string, suggestion?: string, fix?: object}>}
   */
  analyze(context) {
    const violations = [];
    const functionRanges = context.functionRanges;

    if (!functionRanges || functionRanges.length === 0) return violations;

    for (const fn of functionRanges) {
      const body = fn.body || '';
      const bodyUpper = body.toUpperCase();

      const hasCmdletBinding = /\[CMDLETBINDING\s*\(/.test(bodyUpper);
      const hasParamBlock = /\bPARAM\s*\(/.test(bodyUpper);

      if (!hasCmdletBinding && !hasParamBlock) {
        // Missing both
        violations.push({
          line: fn.startLine,
          column: 1,
          message:
            `Function '${fn.name}' is missing both [CmdletBinding()] and param() block.`,
          suggestion:
            'Add [CmdletBinding()] and param() to make this an advanced function with ' +
            'support for common parameters like -Verbose, -Debug, and -ErrorAction.',
          fix: this._buildCmdletBindingAndParamFix(context, fn),
        });
      } else if (!hasCmdletBinding) {
        // Has param but no CmdletBinding
        violations.push({
          line: fn.startLine,
          column: 1,
          message:
            `Function '${fn.name}' has a param() block but is missing [CmdletBinding()].`,
          suggestion:
            'Add [CmdletBinding()] before the param() block to enable advanced function features.',
          fix: this._buildCmdletBindingOnlyFix(context, fn),
        });
      } else if (!hasParamBlock) {
        // Has CmdletBinding but no param — unusual but possible
        violations.push({
          line: fn.startLine,
          column: 1,
          message:
            `Function '${fn.name}' has [CmdletBinding()] but is missing a param() block.`,
          suggestion:
            'Add a param() block after [CmdletBinding()] to declare parameters formally.',
          fix: this._buildParamOnlyFix(context, fn),
        });
      }
    }

    return violations;
  }

  /**
   * Find the line of the opening brace of the function body.
   *
   * @param {object} context - RuleContext
   * @param {object} fn - Function range
   * @returns {number} 1-indexed line number of the opening brace
   */
  _findFunctionBodyStart(context, fn) {
    for (let i = fn.startLine; i <= fn.endLine; i++) {
      const line = context.getLine(i);
      if (line.includes('{')) {
        return i;
      }
    }
    return fn.startLine;
  }

  /**
   * Detect indentation used inside the function body.
   *
   * @param {object} context - RuleContext
   * @param {object} fn - Function range
   * @returns {string} Indentation string (e.g., "    ")
   */
  _detectIndentation(context, fn) {
    const bodyStartLine = this._findFunctionBodyStart(context, fn);
    // Look at the first non-empty line after the opening brace
    for (let i = bodyStartLine + 1; i <= fn.endLine; i++) {
      const line = context.getLine(i);
      const match = line.match(/^(\s+)\S/);
      if (match) {
        return match[1];
      }
    }
    return '    '; // Default to 4 spaces
  }

  /**
   * Build fix to insert both [CmdletBinding()] and param() block.
   */
  _buildCmdletBindingAndParamFix(context, fn) {
    const bodyStartLine = this._findFunctionBodyStart(context, fn);
    const indent = this._detectIndentation(context, fn);

    const insertText =
      `${indent}[CmdletBinding()]\n` +
      `${indent}param(\n` +
      `${indent})\n`;

    return {
      type: 'insert-after',
      line: bodyStartLine,
      text: insertText,
    };
  }

  /**
   * Build fix to insert [CmdletBinding()] before an existing param() block.
   */
  _buildCmdletBindingOnlyFix(context, fn) {
    // Find the param line
    for (let i = fn.startLine; i <= fn.endLine; i++) {
      const line = context.getLine(i);
      if (/\bparam\s*\(/i.test(line)) {
        const indent = line.match(/^(\s*)/)[1];
        return {
          type: 'insert-before',
          line: i,
          text: `${indent}[CmdletBinding()]\n`,
        };
      }
    }

    // Fallback: insert after function opening brace
    return this._buildCmdletBindingAndParamFix(context, fn);
  }

  /**
   * Build fix to insert param() block after [CmdletBinding()].
   */
  _buildParamOnlyFix(context, fn) {
    // Find the CmdletBinding line
    for (let i = fn.startLine; i <= fn.endLine; i++) {
      const line = context.getLine(i);
      if (/\[CmdletBinding\s*\(/i.test(line)) {
        const indent = line.match(/^(\s*)/)[1];
        return {
          type: 'insert-after',
          line: i,
          text: `${indent}param(\n${indent})\n`,
        };
      }
    }

    // Fallback
    return this._buildCmdletBindingAndParamFix(context, fn);
  }
}

// Self-register with the rule registry
ruleRegistry.register(PsParameterBlockRule);
