import { BaseRule } from '../base-rule.js';
import { ruleRegistry } from '../rule-registry.js';
import { SEVERITY } from '../../core/severity.js';

/**
 * PS-NO-WRITE-HOST
 *
 * Discourages use of Write-Host in PowerShell scripts. Write-Host writes
 * directly to the host console and bypasses the output stream, making it
 * impossible to capture, redirect, or pipe the output. Functions should
 * use Write-Output, Write-Verbose, Write-Information, or Write-Warning
 * depending on the intent.
 */
export class PsNoWriteHostRule extends BaseRule {
  constructor() {
    super({
      id: 'PS-NO-WRITE-HOST',
      name: 'PowerShell No Write-Host',
      description:
        'Avoid Write-Host as it bypasses the output stream. Use Write-Output, ' +
        'Write-Verbose, Write-Information, or Write-Warning instead.',
      category: 'best-practice',
      severity: SEVERITY.WARNING,
      languages: ['powershell'],
      hasAutoFix: true,
    });
  }

  /**
   * Analyze PowerShell source for Write-Host usage.
   *
   * @param {object} context - RuleContext
   * @returns {Array<{line: number, column: number, message: string, suggestion?: string, fix?: object}>}
   */
  analyze(context) {
    const violations = [];

    const writeHostPattern = /\bWrite-Host\b/i;
    const matches = context.findLines(writeHostPattern);

    for (const match of matches) {
      const line = match.line;
      const trimmed = line.trim();

      // Skip comment lines
      if (trimmed.startsWith('#')) continue;

      // Skip lines inside block comments (basic heuristic)
      if (trimmed.startsWith('<#') || trimmed.startsWith('*') || trimmed.endsWith('#>')) continue;

      // Find the exact position (case-insensitive search)
      const col = line.search(/\bWrite-Host\b/i);

      if (col === -1) continue;

      // Extract the original casing from the source to use in the fix
      const originalText = line.substring(col, col + 'Write-Host'.length);

      violations.push({
        line: match.lineNumber,
        column: col + 1, // 1-indexed
        message:
          `'${originalText}' writes directly to the host and bypasses the output stream.`,
        suggestion:
          'Use Write-Output for pipeline output, Write-Verbose for detailed logging, ' +
          'Write-Information for informational messages, or Write-Warning for warnings.',
        fix: {
          type: 'replace',
          line: match.lineNumber,
          column: col + 1,
          oldText: originalText,
          newText: 'Write-Output',
        },
      });
    }

    return violations;
  }
}

// Self-register with the rule registry
ruleRegistry.register(PsNoWriteHostRule);
