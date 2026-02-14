import { BaseRule } from '../base-rule.js';
import { ruleRegistry } from '../rule-registry.js';
import { SEVERITY } from '../../core/severity.js';
import { APPROVED_VERBS, VERB_SYNONYMS } from '../../data/powershell-approved-verbs.js';

/**
 * PS-APPROVED-VERBS
 *
 * Ensures that PowerShell function names use only approved verbs from
 * Microsoft's approved verb list. Unapproved verbs cause module import
 * warnings and violate PowerShell community standards.
 */
export class PsApprovedVerbsRule extends BaseRule {
  constructor() {
    super({
      id: 'PS-APPROVED-VERBS',
      name: 'PowerShell Approved Verbs',
      description:
        'PowerShell function names must use approved verbs. ' +
        'Unapproved verbs generate warnings on module import and violate community conventions.',
      category: 'naming',
      severity: SEVERITY.WARNING,
      languages: ['powershell'],
      hasAutoFix: false,
    });
  }

  /**
   * Analyze PowerShell source code for unapproved verb usage in function names.
   *
   * @param {object} context - RuleContext with sourceCode, lines, helpers, etc.
   * @returns {Array<{line: number, column: number, message: string, suggestion?: string}>}
   */
  analyze(context) {
    const violations = [];

    // Match function declarations in the form: function Verb-Noun
    const functionPattern = /\bfunction\s+([\w]+-[\w]+)/i;
    const matches = context.findLines(functionPattern);

    for (const match of matches) {
      const fullName = match.matches[1];
      const dashIndex = fullName.indexOf('-');

      if (dashIndex === -1) {
        // No dash means it doesn't follow Verb-Noun convention at all;
        // that is handled by other rules. Skip here.
        continue;
      }

      const verb = fullName.substring(0, dashIndex);
      const verbLower = verb.toLowerCase();

      // Check if the verb is in the approved list (case-insensitive)
      const isApproved = APPROVED_VERBS.some(
        (approved) => approved.toLowerCase() === verbLower
      );

      if (!isApproved) {
        const column = match.line.indexOf(fullName) + 1;
        let suggestion = `The verb '${verb}' is not in the PowerShell approved verb list.`;

        // Look for a synonym suggestion
        const synonymKey = Object.keys(VERB_SYNONYMS).find(
          (key) => key.toLowerCase() === verbLower
        );

        if (synonymKey && VERB_SYNONYMS[synonymKey]) {
          const recommended = VERB_SYNONYMS[synonymKey];
          const noun = fullName.substring(dashIndex + 1);
          suggestion +=
            ` Consider using '${recommended}-${noun}' instead.` +
            ` Run 'Get-Verb' in PowerShell to see all approved verbs.`;
        } else {
          suggestion += ` Run 'Get-Verb' in PowerShell to see all approved verbs.`;
        }

        violations.push({
          line: match.lineNumber,
          column,
          message: `Function '${fullName}' uses unapproved verb '${verb}'.`,
          suggestion,
        });
      }
    }

    return violations;
  }
}

// Self-register with the rule registry
ruleRegistry.register(PsApprovedVerbsRule);
