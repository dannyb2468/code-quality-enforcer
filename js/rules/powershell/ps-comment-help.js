import { BaseRule } from '../base-rule.js';
import { ruleRegistry } from '../rule-registry.js';
import { SEVERITY } from '../../core/severity.js';

/**
 * PS-COMMENT-HELP
 *
 * Ensures PowerShell functions include comment-based help blocks with at
 * minimum a .SYNOPSIS section. Optionally checks for .DESCRIPTION,
 * .PARAMETER, and .EXAMPLE sections.
 */
export class PsCommentHelpRule extends BaseRule {
  constructor() {
    super({
      id: 'PS-COMMENT-HELP',
      name: 'PowerShell Comment-Based Help',
      description:
        'Functions should include comment-based help with at least a .SYNOPSIS section. ' +
        'Well-documented functions improve discoverability via Get-Help.',
      category: 'best-practice',
      severity: SEVERITY.INFO,
      languages: ['powershell'],
      hasAutoFix: true,
    });
  }

  /**
   * Analyze PowerShell source for missing comment-based help.
   *
   * @param {object} context - RuleContext
   * @returns {Array<{line: number, column: number, message: string, suggestion?: string, fix?: object}>}
   */
  analyze(context) {
    const violations = [];
    const functionRanges = context.functionRanges;

    if (!functionRanges || functionRanges.length === 0) return violations;

    for (const fn of functionRanges) {
      const helpBlock = this._findHelpBlock(context, fn);

      if (!helpBlock) {
        // No comment-based help at all
        violations.push({
          line: fn.startLine,
          column: 1,
          message:
            `Function '${fn.name}' is missing comment-based help.`,
          suggestion:
            'Add a comment-based help block with at least .SYNOPSIS before the function keyword.',
          fix: this._buildHelpBlockFix(fn),
        });
        continue;
      }

      // Help block exists — check for required sections
      if (!helpBlock.hasSynopsis) {
        violations.push({
          line: fn.startLine,
          column: 1,
          message:
            `Function '${fn.name}' has a comment-based help block but is missing .SYNOPSIS.`,
          suggestion: 'Add a .SYNOPSIS section to describe what the function does.',
        });
      }

      // Optional section checks (reported as informational)
      const missingSections = [];
      if (!helpBlock.hasDescription) missingSections.push('.DESCRIPTION');
      if (!helpBlock.hasParameter) missingSections.push('.PARAMETER');
      if (!helpBlock.hasExample) missingSections.push('.EXAMPLE');

      if (missingSections.length > 0) {
        violations.push({
          line: fn.startLine,
          column: 1,
          message:
            `Function '${fn.name}' help block is missing recommended sections: ${missingSections.join(', ')}.`,
          suggestion:
            'Consider adding these sections to improve documentation completeness.',
        });
      }
    }

    return violations;
  }

  /**
   * Search for a comment-based help block immediately preceding the function declaration.
   * A valid help block is a <# ... #> block comment that contains .SYNOPSIS.
   *
   * @param {object} context - RuleContext
   * @param {object} fn - Function range object
   * @returns {{ hasSynopsis: boolean, hasDescription: boolean, hasParameter: boolean, hasExample: boolean } | null}
   */
  _findHelpBlock(context, fn) {
    // Look backwards from the function start line for a block comment ending with #>
    let blockEnd = -1;
    let blockStart = -1;

    for (let i = fn.startLine - 1; i >= 1; i--) {
      const line = context.getLine(i).trim();

      // Skip empty lines between function keyword and potential help block
      if (line === '' && blockEnd === -1) continue;

      // Skip attribute lines like [CmdletBinding()]
      if (line.startsWith('[') && blockEnd === -1) continue;

      // Found the end of a block comment
      if (line.endsWith('#>') || line === '#>') {
        blockEnd = i;
        // If the block starts and ends on the same line
        if (line.startsWith('<#')) {
          blockStart = i;
          break;
        }
        continue;
      }

      // Inside a block comment, look for the start
      if (blockEnd !== -1) {
        if (line.startsWith('<#') || line === '<#') {
          blockStart = i;
          break;
        }
        continue;
      }

      // If we hit a non-empty, non-comment, non-attribute line before finding
      // a block comment, there is no help block.
      break;
    }

    if (blockStart === -1 || blockEnd === -1) return null;

    // Gather the block content
    let blockContent = '';
    for (let i = blockStart; i <= blockEnd; i++) {
      blockContent += context.getLine(i) + '\n';
    }

    const upper = blockContent.toUpperCase();

    return {
      hasSynopsis: upper.includes('.SYNOPSIS'),
      hasDescription: upper.includes('.DESCRIPTION'),
      hasParameter: upper.includes('.PARAMETER'),
      hasExample: upper.includes('.EXAMPLE'),
    };
  }

  /**
   * Build an auto-fix object that inserts a template help block before the function.
   *
   * @param {object} fn - Function range with name, startLine
   * @returns {object} Fix descriptor
   */
  _buildHelpBlockFix(fn) {
    const exampleName = fn.name || 'Example-Usage';

    const helpTemplate =
      '<#\n' +
      '.SYNOPSIS\n' +
      '    Brief description of the function.\n' +
      '\n' +
      '.DESCRIPTION\n' +
      '    Detailed description.\n' +
      '\n' +
      '.PARAMETER ParameterName\n' +
      '    Description of parameter.\n' +
      '\n' +
      '.EXAMPLE\n' +
      `    ${exampleName}\n` +
      '#>\n';

    return {
      type: 'insert-before',
      line: fn.startLine,
      text: helpTemplate,
    };
  }
}

// Self-register with the rule registry
ruleRegistry.register(PsCommentHelpRule);
