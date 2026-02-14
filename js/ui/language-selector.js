/**
 * language-selector.js
 * Manages the language dropdown selector in the Code Quality Enforcer header.
 */

export class LanguageSelector {
    /**
     * @param {string} selectId - DOM id of the <select> element
     * @param {Function} onChange - Callback invoked with the selected language value on change
     */
    constructor(selectId, onChange) {
        this._select = document.getElementById(selectId);
        if (!this._select) {
            throw new Error(`Language selector element not found: #${selectId}`);
        }

        this._onChange = onChange;

        this._select.addEventListener('change', () => {
            const language = this._select.value;
            if (typeof this._onChange === 'function') {
                this._onChange(language);
            }
        });
    }

    /**
     * Programmatically sets the dropdown value.
     * @param {string} lang - The value to select (e.g. 'auto', 'powershell', 'vba')
     */
    setLanguage(lang) {
        this._select.value = lang;
    }

    /**
     * Returns the current selected value.
     * @returns {string}
     */
    getLanguage() {
        return this._select.value;
    }

    /**
     * Shows the "Auto-detected" badge element next to the selector.
     * Looks for an element with class 'auto-detected-badge' in the selector wrapper,
     * creating it if it does not yet exist.
     */
    showDetectedBadge() {
        let badge = this._getBadgeElement();
        if (!badge) {
            badge = this._createBadgeElement();
        }
        badge.style.display = 'inline-flex';
    }

    /**
     * Hides the "Auto-detected" badge element.
     */
    hideDetectedBadge() {
        const badge = this._getBadgeElement();
        if (badge) {
            badge.style.display = 'none';
        }
    }

    /**
     * Finds the existing badge element within the selector's parent wrapper.
     * @returns {HTMLElement|null}
     */
    _getBadgeElement() {
        const wrapper = this._select.parentElement;
        return wrapper ? wrapper.querySelector('.auto-detected-badge') : null;
    }

    /**
     * Creates the "Auto-detected" badge element and appends it to the selector wrapper.
     * @returns {HTMLElement}
     */
    _createBadgeElement() {
        const badge = document.createElement('span');
        badge.className = 'badge badge-info auto-detected-badge';
        badge.textContent = 'Auto-detected';
        badge.style.marginLeft = 'var(--space-xs)';
        badge.style.display = 'none';

        const wrapper = this._select.parentElement;
        if (wrapper) {
            wrapper.appendChild(badge);
        }
        return badge;
    }
}
