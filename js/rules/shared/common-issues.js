import { BaseRule } from '../base-rule.js';
import { ruleRegistry } from '../rule-registry.js';
import { SEVERITY } from '../../core/severity.js';

class TrailingWhitespaceRule extends BaseRule {
    get id() { return 'SHARED-TRAILING-WHITESPACE'; }
    get name() { return 'Trailing Whitespace'; }
    get language() { return 'all'; }
    get defaultSeverity() { return SEVERITY.SUGGESTION; }
    get category() { return 'style'; }
    get description() {
        return 'Detects trailing whitespace (spaces or tabs) at the end of lines.';
    }

    analyze(context) {
        const violations = [];
        for (let i = 0; i < context.lines.length; i++) {
            const line = context.lines[i];
            const match = line.match(/[ \t]+$/);
            if (match) {
                violations.push({
                    line: i + 1,
                    column: match.index + 1,
                    message: `Line has ${match[0].length} trailing whitespace character(s).`,
                    suggestion: 'Remove trailing whitespace.'
                });
            }
        }
        return violations;
    }

    fix(code, violations) {
        return code.split(/\r?\n/).map(line => line.replace(/[ \t]+$/, '')).join('\n');
    }
}

class MixedLineEndingsRule extends BaseRule {
    get id() { return 'SHARED-MIXED-LINE-ENDINGS'; }
    get name() { return 'Mixed Line Endings'; }
    get language() { return 'all'; }
    get defaultSeverity() { return SEVERITY.INFO; }
    get category() { return 'style'; }
    get description() {
        return 'Detects mixed use of CRLF (\\r\\n) and LF (\\n) line endings.';
    }

    analyze(context) {
        const violations = [];
        const crlfCount = (context.sourceCode.match(/\r\n/g) || []).length;
        const rawLfCount = (context.sourceCode.match(/(?<!\r)\n/g) || []).length;

        if (crlfCount > 0 && rawLfCount > 0) {
            const majority = crlfCount >= rawLfCount ? 'CRLF' : 'LF';
            const minority = crlfCount >= rawLfCount ? 'LF' : 'CRLF';
            const minorityCount = Math.min(crlfCount, rawLfCount);

            violations.push({
                line: 1,
                column: 1,
                message: `Mixed line endings detected: ${crlfCount} CRLF and ${rawLfCount} LF. ${minorityCount} ${minority} line(s) should be converted to ${majority}.`,
                suggestion: `Normalize all line endings to ${majority}.`
            });
        }

        return violations;
    }

    fix(code, violations) {
        if (violations.length === 0) return code;

        const crlfCount = (code.match(/\r\n/g) || []).length;
        const rawLfCount = (code.match(/(?<!\r)\n/g) || []).length;

        if (crlfCount >= rawLfCount) {
            return code.replace(/(?<!\r)\n/g, '\r\n');
        } else {
            return code.replace(/\r\n/g, '\n');
        }
    }
}

ruleRegistry.register(TrailingWhitespaceRule);
ruleRegistry.register(MixedLineEndingsRule);

export { TrailingWhitespaceRule, MixedLineEndingsRule };
