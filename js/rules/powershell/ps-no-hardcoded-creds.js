import { BaseRule } from '../base-rule.js';
import { ruleRegistry } from '../rule-registry.js';
import { SEVERITY } from '../../core/severity.js';
import { CREDENTIAL_PATTERNS } from '../../data/credential-patterns.js';

/**
 * PS-NO-HARDCODED-CREDS
 *
 * Detects hardcoded credentials, secrets, tokens, and passwords in
 * PowerShell source code. This is a security rule that reports at ERROR
 * severity since hardcoded credentials are a critical security risk.
 */
export class PsNoHardcodedCredsRule extends BaseRule {
  constructor() {
    super({
      id: 'PS-NO-HARDCODED-CREDS',
      name: 'PowerShell No Hardcoded Credentials',
      description:
        'Source code must not contain hardcoded passwords, API keys, tokens, ' +
        'connection strings with credentials, or other secrets.',
      category: 'security',
      severity: SEVERITY.ERROR,
      languages: ['powershell'],
      hasAutoFix: false,
    });
  }

  /**
   * Analyze PowerShell source for hardcoded credentials.
   *
   * @param {object} context - RuleContext
   * @returns {Array<{line: number, column: number, message: string, suggestion?: string}>}
   */
  analyze(context) {
    const violations = [];

    if (!CREDENTIAL_PATTERNS || CREDENTIAL_PATTERNS.length === 0) {
      return violations;
    }

    for (let i = 1; i <= context.lineCount; i++) {
      const line = context.getLine(i);

      // Skip comment lines to reduce false positives
      const trimmed = line.trim();
      if (trimmed.startsWith('#') && !trimmed.startsWith('#requires')) continue;

      for (const pattern of CREDENTIAL_PATTERNS) {
        const regex = pattern.pattern instanceof RegExp
          ? new RegExp(pattern.pattern.source, pattern.pattern.flags)
          : new RegExp(pattern.pattern, 'i');

        const match = regex.exec(line);

        if (match) {
          const column = match.index + 1; // 1-indexed

          violations.push({
            line: i,
            column,
            message: pattern.message || `Potential hardcoded credential detected: ${match[0]}`,
            suggestion:
              'Store credentials in a secure vault (Azure Key Vault, AWS Secrets Manager), ' +
              'use environment variables, or leverage PowerShell SecretManagement module. ' +
              'Never commit secrets to source control.',
          });

          // Only report one credential pattern match per line to avoid
          // flooding the user with overlapping detections.
          break;
        }
      }
    }

    return violations;
  }
}

// Self-register with the rule registry
ruleRegistry.register(PsNoHardcodedCredsRule);
