import { SEVERITY } from '../core/severity.js';

export class BaseRule {
    constructor(options = {}) {
        if (new.target === BaseRule) {
            throw new Error('BaseRule is abstract and cannot be instantiated directly.');
        }
        this._options = options;
    }

    get id() {
        if (this._options.id) return this._options.id;
        throw new Error(`Rule ${this.constructor.name} must implement the 'id' getter.`);
    }

    get name() {
        if (this._options.name) return this._options.name;
        throw new Error(`Rule ${this.constructor.name} must implement the 'name' getter.`);
    }

    get language() {
        if (this._options.languages && this._options.languages.length > 0) return this._options.languages[0];
        if (this._options.language) return this._options.language;
        throw new Error(`Rule ${this.constructor.name} must implement the 'language' getter.`);
    }

    get defaultSeverity() {
        if (this._options.severity) return this._options.severity;
        if (this._options.defaultSeverity) return this._options.defaultSeverity;
        throw new Error(`Rule ${this.constructor.name} must implement the 'defaultSeverity' getter.`);
    }

    get category() {
        if (this._options.category) return this._options.category;
        throw new Error(`Rule ${this.constructor.name} must implement the 'category' getter.`);
    }

    get description() {
        if (this._options.description) return this._options.description;
        throw new Error(`Rule ${this.constructor.name} must implement the 'description' getter.`);
    }

    analyze(context) {
        throw new Error(`Rule ${this.constructor.name} must implement the 'analyze(context)' method.`);
    }

    fix(code, violations) {
        return code;
    }
}
