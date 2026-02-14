/**
 * rule-registry.js
 * Singleton registry that stores all rule instances and provides lookup methods.
 */

/**
 * RuleRegistry is a singleton that manages the collection of all registered rules.
 *
 * Rules are stored by their unique `id` and also indexed by target language
 * so they can be efficiently retrieved for a given analysis context.
 */
class RuleRegistry {

    constructor() {
        /** @type {Map<string, import('./base-rule.js').BaseRule>} */
        this._rules = new Map();

        /** @type {{ powershell: Array, vba: Array, all: Array }} */
        this._rulesByLanguage = {
            powershell: [],
            vba: [],
            all: []
        };
    }

    /**
     * Register a rule class with the registry.
     * The class is instantiated and stored. If a rule with the same id is
     * already registered, a console warning is emitted and the duplicate is
     * skipped.
     *
     * @param {new () => import('./base-rule.js').BaseRule} RuleClass
     *   A constructor / class that extends BaseRule.
     */
    register(RuleClass) {
        const instance = new RuleClass();
        const id = instance.id;

        if (this._rules.has(id)) {
            console.warn(
                `[RuleRegistry] Rule "${id}" is already registered. Skipping duplicate.`
            );
            return;
        }

        this._rules.set(id, instance);

        const lang = instance.language;
        if (this._rulesByLanguage[lang]) {
            this._rulesByLanguage[lang].push(instance);
        } else {
            // If someone creates a rule with an unexpected language value,
            // fall it back into the "all" bucket so it still runs.
            console.warn(
                `[RuleRegistry] Rule "${id}" has unknown language "${lang}". ` +
                'Registering under "all".'
            );
            this._rulesByLanguage.all.push(instance);
        }
    }

    /**
     * Get all rules that apply to the given language.
     * This includes both language-specific rules and rules targeting "all" languages.
     *
     * @param {string} lang  "powershell" | "vba"
     * @returns {Array<import('./base-rule.js').BaseRule>}
     */
    getRulesForLanguage(lang) {
        const languageSpecific = this._rulesByLanguage[lang] || [];
        const universal = this._rulesByLanguage.all || [];
        return [...languageSpecific, ...universal];
    }

    /**
     * Look up a single rule by its unique id.
     *
     * @param {string} id  The rule identifier, e.g. "PS-APPROVED-VERBS".
     * @returns {import('./base-rule.js').BaseRule | undefined}
     */
    getRule(id) {
        return this._rules.get(id);
    }

    /**
     * Return an array of all registered rule instances.
     *
     * @returns {Array<import('./base-rule.js').BaseRule>}
     */
    getAllRules() {
        return Array.from(this._rules.values());
    }

    /**
     * Return the total number of registered rules.
     *
     * @returns {number}
     */
    getRuleCount() {
        return this._rules.size;
    }
}

/**
 * Singleton instance of the rule registry.
 * Import this to register or retrieve rules from anywhere in the application.
 */
export const ruleRegistry = new RuleRegistry();
