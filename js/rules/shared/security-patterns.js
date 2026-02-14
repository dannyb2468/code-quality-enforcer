import { BaseRule } from '../base-rule.js';
import { ruleRegistry } from '../rule-registry.js';
import { SEVERITY } from '../../core/severity.js';
import { CREDENTIAL_PATTERNS } from '../../data/credential-patterns.js';

const EXTRA_PATTERNS = [
    {
        id: 'url-credentials',
        pattern: /https?:\/\/[^:\/\s]+:[^@\/\s]+@/gi,
        message: 'URL with embedded credentials detected.',
        severity: 'error'
    },
    {
        id: 'private-key',
        pattern: /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----/g,
        message: 'Private key content detected in source code.',
        severity: 'error'
    },
    {
        id: 'base64-secret',
        pattern: /(?:password|secret|key|token)\s*[:=]\s*['"][A-Za-z0-9+\/]{40,}={0,2}['"]/gi,
        message: 'Possible Base64-encoded credential detected.',
        severity: 'warning'
    }
];

class SharedSecurityScanRule extends BaseRule {
    get id() { return 'SHARED-SECURITY-SCAN'; }
    get name() { return 'Security Pattern Scanner'; }
    get language() { return 'all'; }
    get defaultSeverity() { return SEVERITY.ERROR; }
    get category() { return 'security'; }
    get description() {
        return 'Scans for hardcoded credentials, API keys, tokens, private keys, and other secrets.';
    }

    analyze(context) {
        const violations = [];
        const allPatterns = [...CREDENTIAL_PATTERNS, ...EXTRA_PATTERNS];

        for (let i = 0; i < context.lines.length; i++) {
            const line = context.lines[i];
            const lineNumber = i + 1;

            // Skip comment-only lines
            if (context.language === 'powershell' && /^\s*#/.test(line) && !/^\s*#Requires/.test(line)) continue;
            if (context.language === 'vba' && /^\s*'/.test(line)) continue;

            for (const pat of allPatterns) {
                // Ensure the 'g' flag is set so exec() advances lastIndex
                const flags = pat.pattern.flags.includes('g')
                    ? pat.pattern.flags
                    : pat.pattern.flags + 'g';
                const regex = new RegExp(pat.pattern.source, flags);
                let match;
                while ((match = regex.exec(line)) !== null) {
                    violations.push({
                        line: lineNumber,
                        column: match.index + 1,
                        message: pat.message,
                        suggestion: 'Move sensitive values to environment variables, a secrets vault, or a configuration file excluded from source control.'
                    });
                    // Safety: break if regex somehow doesn't advance
                    if (match[0].length === 0) break;
                }
            }
        }

        return violations;
    }
}

ruleRegistry.register(SharedSecurityScanRule);
export { SharedSecurityScanRule };
