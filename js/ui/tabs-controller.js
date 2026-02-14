/**
 * tabs-controller.js
 * Manages tab switching for the output panel in the Code Quality Enforcer.
 */

export class TabsController {
    /**
     * @param {string} tabsNavId - DOM id of the container element holding the .tab buttons
     */
    constructor(tabsNavId) {
        this._nav = document.getElementById(tabsNavId);
        if (!this._nav) {
            // Fall back to querying by role or class if id is not set on the nav element.
            // The HTML uses <nav class="tabs" role="tablist"> without an id,
            // so accept a selector or the element's parent.
            this._nav = document.querySelector(`#${tabsNavId}`) || document.querySelector(tabsNavId);
        }
        if (!this._nav) {
            throw new Error(`Tabs navigation element not found: ${tabsNavId}`);
        }

        this._activeTab = null;
        this._changeCallbacks = [];

        // Determine initial active tab from DOM
        const activeButton = this._nav.querySelector('.tab.active');
        if (activeButton) {
            this._activeTab = activeButton.dataset.tab || null;
        }

        // Bind click handlers on all .tab buttons
        this._buttons = Array.from(this._nav.querySelectorAll('.tab'));
        this._buttons.forEach((btn) => {
            btn.addEventListener('click', () => {
                const tabName = btn.dataset.tab;
                if (tabName && tabName !== this._activeTab) {
                    this.activate(tabName);
                }
            });
        });
    }

    /**
     * Activates the given tab by name, deactivating all others.
     * Updates both button states and corresponding tab-content panels.
     * @param {string} tabName - The tab name matching a data-tab attribute
     */
    activate(tabName) {
        // Deactivate all tab buttons
        this._buttons.forEach((btn) => {
            const isTarget = btn.dataset.tab === tabName;
            btn.classList.toggle('active', isTarget);
            btn.setAttribute('aria-selected', isTarget ? 'true' : 'false');
        });

        // Deactivate all tab content panels and activate the matching one
        const allPanels = document.querySelectorAll('.tab-content');
        allPanels.forEach((panel) => {
            const panelTabName = panel.id.replace(/^tab-/, '');
            panel.classList.toggle('active', panelTabName === tabName);
        });

        const previousTab = this._activeTab;
        this._activeTab = tabName;

        // Notify listeners if the tab actually changed
        if (previousTab !== tabName) {
            this._changeCallbacks.forEach((cb) => cb(tabName, previousTab));
        }
    }

    /**
     * Returns the name of the currently active tab.
     * @returns {string|null}
     */
    getActiveTab() {
        return this._activeTab;
    }

    /**
     * Registers a callback to be invoked when the active tab changes.
     * @param {Function} callback - Called with (newTabName, previousTabName)
     */
    onTabChange(callback) {
        if (typeof callback === 'function') {
            this._changeCallbacks.push(callback);
        }
    }
}
