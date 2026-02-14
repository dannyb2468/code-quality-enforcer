/**
 * theme-toggle.js
 * Manages dark/light theme toggling with localStorage persistence
 * and Monaco Editor theme synchronization.
 */

const STORAGE_KEY = 'cqe-theme';
const DARK_THEME = 'dark';
const LIGHT_THEME = 'light';

export class ThemeToggle {
    /**
     * @param {string} buttonId - DOM id of the toggle button element
     */
    constructor(buttonId) {
        this._button = document.getElementById(buttonId);
        if (!this._button) {
            throw new Error(`Theme toggle button not found: #${buttonId}`);
        }

        // Load saved theme or default to dark
        this._theme = localStorage.getItem(STORAGE_KEY) || DARK_THEME;

        // Apply the initial theme
        this._applyTheme(this._theme);

        // Toggle on click
        this._button.addEventListener('click', () => {
            this._theme = this._theme === DARK_THEME ? LIGHT_THEME : DARK_THEME;
            localStorage.setItem(STORAGE_KEY, this._theme);
            this._applyTheme(this._theme);
        });
    }

    /**
     * Returns the current theme string ('dark' or 'light').
     * @returns {string}
     */
    getTheme() {
        return this._theme;
    }

    /**
     * Applies the given theme to the document and synchronizes with Monaco.
     * @param {string} theme - 'dark' or 'light'
     */
    _applyTheme(theme) {
        // Set data-theme attribute on document root for CSS variable switching
        document.documentElement.dataset.theme = theme;

        // Update button icon display
        this._updateButtonIcon(theme);

        // Synchronize Monaco Editor theme if Monaco is loaded
        this._syncMonacoTheme(theme);
    }

    /**
     * Updates the button icon to reflect the current theme.
     * Shows moon icon in dark mode, sun icon in light mode.
     * @param {string} theme
     */
    _updateButtonIcon(theme) {
        // The HTML has .theme-icon-dark and .theme-icon-light children;
        // CSS handles show/hide via [data-theme] selectors.
        // As a fallback, if the spans don't exist, set textContent directly.
        const darkIcon = this._button.querySelector('.theme-icon-dark');
        const lightIcon = this._button.querySelector('.theme-icon-light');

        if (!darkIcon && !lightIcon) {
            // No icon spans exist; set the button text directly
            this._button.textContent = theme === DARK_THEME ? '\u263E' : '\u2600';
        }
        // If icon spans exist, CSS [data-theme] rules handle visibility.
    }

    /**
     * Tells Monaco to switch between 'vs-dark' and 'vs' themes.
     * @param {string} theme
     */
    _syncMonacoTheme(theme) {
        if (typeof monaco !== 'undefined' && monaco.editor) {
            const monacoTheme = theme === DARK_THEME ? 'vs-dark' : 'vs';
            monaco.editor.setTheme(monacoTheme);
        }
    }
}
