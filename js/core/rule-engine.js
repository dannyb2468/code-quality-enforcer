import { ruleRegistry } from '../rules/rule-registry.js';
import { RuleContext } from './rule-context.js';
import { SEVERITY_ORDER } from './severity.js';

export class RuleEngine {
    constructor(options = {}) {
        this.disabledRules = new Set(options.disabledRules || []);
        this.severityOverrides = options.severityOverrides || {};
    }

    analyze(code, language) {
        const startTime = performance.now();
        const context = new RuleContext(code, language);
        const rules = ruleRegistry.getRulesForLanguage(language);
        const allViolations = [];
        const ruleResults = [];

        for (const rule of rules) {
            if (this.disabledRules.has(rule.id)) continue;

            const ruleStart = performance.now();
            let violations = [];
            try {
                const result = rule.analyze(context);
                // Handle rules that return {violations: [...]} or just [...]
                if (Array.isArray(result)) {
                    violations = result;
                } else if (result && Array.isArray(result.violations)) {
                    violations = result.violations;
                }
            } catch (err) {
                console.error(`Rule ${rule.id} threw an error:`, err);
                violations = [];
            }
            const ruleElapsed = performance.now() - ruleStart;

            const severity = this.severityOverrides[rule.id] || rule.defaultSeverity;
            violations.forEach(v => {
                v.ruleId = rule.id;
                v.ruleName = rule.name;
                v.severity = severity;
                v.category = rule.category;
            });

            allViolations.push(...violations);
            ruleResults.push({
                ruleId: rule.id,
                ruleName: rule.name,
                violationCount: violations.length,
                executionTimeMs: ruleElapsed
            });
        }

        const totalTime = performance.now() - startTime;

        allViolations.sort((a, b) => {
            if (a.line !== b.line) return a.line - b.line;
            const ai = SEVERITY_ORDER.indexOf(a.severity);
            const bi = SEVERITY_ORDER.indexOf(b.severity);
            return ai - bi;
        });

        return {
            language,
            totalViolations: allViolations.length,
            violations: allViolations,
            ruleResults,
            summary: this._buildSummary(allViolations),
            executionTimeMs: totalTime
        };
    }

    autoFix(code, language) {
        const rules = ruleRegistry.getRulesForLanguage(language);
        let fixedCode = code;

        for (const rule of rules) {
            if (this.disabledRules.has(rule.id)) continue;

            try {
                const context = new RuleContext(fixedCode, language);
                const analyzeResult = rule.analyze(context);
                const violations = Array.isArray(analyzeResult) ? analyzeResult :
                    (analyzeResult && Array.isArray(analyzeResult.violations)) ? analyzeResult.violations : [];
                if (violations.length > 0) {
                    const result = rule.fix(fixedCode, violations);
                    if (typeof result === 'string' && result !== fixedCode) {
                        fixedCode = result;
                    }
                }
            } catch (err) {
                console.error(`Auto-fix for rule ${rule.id} threw an error:`, err);
            }
        }
        return fixedCode;
    }

    _buildSummary(violations) {
        const bySeverity = { error: 0, warning: 0, info: 0, suggestion: 0 };
        const byCategory = {};
        for (const v of violations) {
            bySeverity[v.severity] = (bySeverity[v.severity] || 0) + 1;
            byCategory[v.category] = (byCategory[v.category] || 0) + 1;
        }
        return { bySeverity, byCategory };
    }
}
