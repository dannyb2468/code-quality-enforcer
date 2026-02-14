import { BaseRule } from '../base-rule.js';
import { ruleRegistry } from '../rule-registry.js';
import { SEVERITY } from '../../core/severity.js';
import { CREDENTIAL_PATTERNS } from '../../data/credential-patterns.js';

/**
 * VBA-NO-HARDCODED-CREDS
 *
 * Detects hard-coded credentials and secrets in VBA source code.
 *
 * In addition to the shared CREDENTIAL_PATTERNS (which cover generic secrets
 * such as API keys, tokens, passwords in strings, etc.), this rule also checks
 * for VBA-specific credential patterns:
 *
 *   - ADODB / OLE DB connection strings containing `Password=...`
 *   - Provider-based connection strings with embedded credentials
 *   - Direct `.Password = "..."` property assignments commonly used
 *     with Outlook, Excel protection, or ADODB objects
 *
 * No auto-fix is provided — credentials must be moved to a secure store.
 */
export class VbaNoHardcodedCredsRule extends BaseRule {
  constructor() {
    super({
      id: 'VBA-NO-HARDCODED-CREDS',
      name: 'No Hard-coded Credentials',
      description:
        'Detects hard-coded passwords, API keys, tokens, and connection strings with embedded credentials.',
      category: 'security',
      severity: SEVERITY.ERROR,
      language: 'vba',
    });

    // VBA-specific credential patterns
    this._vbaPatterns = [
      {
        regex: /Provider\s*=\s*[^;]*;[^"]*Password\s*=\s*[^;]+/i,
        message:
          'Connection string contains an embedded password. Store credentials in a secure configuration or use Windows authentication.',
      },
      {
        regex: /(?:Data\s+Source|Server)\s*=\s*[^;]*;[^"]*(?:Password|Pwd)\s*=\s*[^;]+/i,
        message:
          'ADODB/OLE DB connection string contains embedded credentials. Use a trusted connection or externalize credentials.',
      },
      {
        regex: /\.Password\s*=\s*"[^"]+"/i,
        message:
          'Password is assigned as a hard-coded string via a property. Retrieve the password from a secure store instead.',
      },
      {
        regex: /\.Password\s*=\s*"[^"]*"\s*$/i,
        // Specifically catch single-line property assignments ending the line
        message:
          'Hard-coded password property assignment detected. Avoid embedding credentials in source code.',
        // This overlaps slightly with the pattern above; the deduplication
        // logic below ensures we only report one violation per line.
      },
    ];
  }

  /**
   * @param {object} context - RuleContext
   * @returns {{ violations: Array }}
   */
  analyze(context) {
    const violations = [];

    for (let i = 1; i <= context.lineCount; i++) {
      const line = context.getLine(i);
      const trimmed = line.trim();

      // Skip comment-only lines
      if (trimmed.startsWith("'") || /^Rem\s/i.test(trimmed)) {
        continue;
      }

      // Track whether this line already has a violation to avoid duplicates
      let lineHasViolation = false;

      // --- Shared credential patterns ---
      for (const pattern of CREDENTIAL_PATTERNS) {
        const regex = pattern.pattern instanceof RegExp
          ? new RegExp(pattern.pattern.source, pattern.pattern.flags)
          : new RegExp(pattern.pattern, 'i');

        if (regex.test(line)) {
          violations.push({
            line: i,
            column: this._matchColumn(line, regex),
            message: pattern.message || 'Potential hard-coded credential detected.',
            suggestion: pattern.suggestion || 'Move the credential to a secure configuration store.',
          });
          lineHasViolation = true;
          break; // one shared-pattern violation per line is enough
        }
      }

      // --- VBA-specific patterns ---
      if (!lineHasViolation) {
        for (const vbaPattern of this._vbaPatterns) {
          if (vbaPattern.regex.test(line)) {
            violations.push({
              line: i,
              column: this._matchColumn(line, vbaPattern.regex),
              message: vbaPattern.message,
              suggestion: 'Move credentials to an environment variable, registry key, or encrypted configuration file.',
            });
            // One violation per line
            break;
          }
        }
      }
    }

    return { violations };
  }

  /**
   * Determine the 1-based column of the first match within a line.
   *
   * @param {string} line
   * @param {RegExp}  regex
   * @returns {number}
   * @private
   */
  _matchColumn(line, regex) {
    const match = line.match(regex);
    if (match && match.index !== undefined) {
      return match.index + 1;
    }
    return 1;
  }
}

// Self-register with the global rule registry
ruleRegistry.register(VbaNoHardcodedCredsRule);
