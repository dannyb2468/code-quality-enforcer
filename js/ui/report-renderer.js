/**
 * report-renderer.js
 * Generates HTML for analysis reports and statistics in the Code Quality Enforcer.
 */

import { SEVERITY_LABELS } from '../core/severity.js';

/**
 * Color mappings for severity levels used in badges and summary cards.
 */
const SEVERITY_COLORS = {
    error: 'var(--color-error)',
    warning: 'var(--color-warning)',
    info: 'var(--color-info)',
    suggestion: 'var(--color-text-muted)'
};

const SEVERITY_BG_COLORS = {
    error: 'var(--color-error-muted)',
    warning: 'var(--color-warning-muted)',
    info: 'var(--color-info-muted)',
    suggestion: 'var(--color-surface-variant)'
};

/**
 * A palette of colors for category breakdown bars.
 */
const CATEGORY_COLORS = [
    '#3b82f6', '#8b5cf6', '#06b6d4', '#10b981',
    '#f59e0b', '#ef4444', '#ec4899', '#6366f1'
];

export class ReportRenderer {
    /**
     * @param {string} containerId - DOM id of the container to render reports into
     */
    constructor(containerId) {
        this._container = document.getElementById(containerId);
        if (!this._container) {
            throw new Error(`Report container element not found: #${containerId}`);
        }
    }

    /**
     * Renders the full analysis report (violations table, summary cards, category breakdown).
     * @param {object} analysisResult - Result object from RuleEngine.analyze()
     */
    render(analysisResult) {
        const { violations, summary, totalViolations } = analysisResult;

        if (!violations || totalViolations === 0) {
            this._container.innerHTML = this._renderEmptyState();
            return;
        }

        const summaryCardsHTML = this._renderSummaryCards(summary, totalViolations);
        const tableHTML = this._renderViolationsTable(violations);
        const categoryHTML = this._renderCategoryBreakdown(summary.byCategory);

        this._container.innerHTML = `
            ${summaryCardsHTML}
            ${tableHTML}
            ${categoryHTML}
        `;

        // Attach click handlers for line number links
        this._container.querySelectorAll('.goto-line').forEach((el) => {
            el.addEventListener('click', (e) => {
                e.preventDefault();
                const line = parseInt(el.dataset.line, 10);
                if (!isNaN(line)) {
                    this._container.dispatchEvent(
                        new CustomEvent('goto-line', {
                            detail: { line },
                            bubbles: true
                        })
                    );
                }
            });
        });
    }

    /**
     * Renders the stats tab content (overview cards, per-rule breakdown, category bar chart).
     * @param {object} analysisResult - Result object from RuleEngine.analyze()
     */
    renderStats(analysisResult) {
        const { ruleResults, totalViolations, executionTimeMs, summary } = analysisResult;

        const totalRulesRun = ruleResults ? ruleResults.length : 0;
        const passRate = totalRulesRun > 0
            ? Math.round(((totalRulesRun - ruleResults.filter(r => r.violationCount > 0).length) / totalRulesRun) * 100)
            : 100;

        const statsGridHTML = `
            <div class="stats-grid">
                <div class="stat-card stat-info">
                    <span class="stat-value">${totalRulesRun}</span>
                    <span class="stat-label">Rules Run</span>
                </div>
                <div class="stat-card stat-error">
                    <span class="stat-value">${totalViolations}</span>
                    <span class="stat-label">Total Violations</span>
                </div>
                <div class="stat-card">
                    <span class="stat-value">${executionTimeMs.toFixed(1)}ms</span>
                    <span class="stat-label">Execution Time</span>
                </div>
                <div class="stat-card stat-success">
                    <span class="stat-value">${passRate}%</span>
                    <span class="stat-label">Pass Rate</span>
                </div>
            </div>
        `;

        const ruleBreakdownHTML = this._renderRuleBreakdownTable(ruleResults);
        const categoryBarHTML = this._renderCategoryBarChart(summary.byCategory);

        this._container.innerHTML = `
            ${statsGridHTML}
            ${ruleBreakdownHTML}
            ${categoryBarHTML}
        `;
    }

    /**
     * Clears the container content.
     */
    clear() {
        this._container.innerHTML = '';
    }

    // -----------------------------------------------------------------------
    // Private rendering helpers
    // -----------------------------------------------------------------------

    /**
     * Renders the empty state (no violations found).
     * @returns {string}
     */
    _renderEmptyState() {
        return `
            <div class="empty-state">
                <span class="empty-state-icon" aria-hidden="true" style="color: var(--color-success);">&#10004;</span>
                <p>No issues found! Your code looks great.</p>
            </div>
        `;
    }

    /**
     * Renders summary cards for total violations and per-severity counts.
     * @param {object} summary
     * @param {number} totalViolations
     * @returns {string}
     */
    _renderSummaryCards(summary, totalViolations) {
        const { bySeverity } = summary;

        const cards = [
            { label: 'Total Violations', count: totalViolations, color: 'var(--color-primary)', bg: 'var(--color-primary-muted)' },
            { label: 'Errors', count: bySeverity.error || 0, color: SEVERITY_COLORS.error, bg: SEVERITY_BG_COLORS.error },
            { label: 'Warnings', count: bySeverity.warning || 0, color: SEVERITY_COLORS.warning, bg: SEVERITY_BG_COLORS.warning },
            { label: 'Info', count: (bySeverity.info || 0) + (bySeverity.suggestion || 0), color: SEVERITY_COLORS.info, bg: SEVERITY_BG_COLORS.info }
        ];

        const cardsHTML = cards.map((card) => `
            <div class="stat-card" style="border-left: 3px solid ${card.color}; background: ${card.bg};">
                <span class="stat-value" style="color: ${card.color};">${card.count}</span>
                <span class="stat-label">${card.label}</span>
            </div>
        `).join('');

        return `<div class="stats-grid" style="margin-bottom: var(--space-lg);">${cardsHTML}</div>`;
    }

    /**
     * Renders the violations table.
     * @param {Array} violations
     * @returns {string}
     */
    _renderViolationsTable(violations) {
        const rows = violations.map((v) => {
            const severityInfo = SEVERITY_LABELS[v.severity] || { label: v.severity, icon: '' };
            const severityClass = `severity-${v.severity}`;

            return `
                <tr>
                    <td>
                        <span class="badge badge-${v.severity === 'suggestion' ? 'info' : v.severity}">
                            ${severityInfo.icon} ${severityInfo.label}
                        </span>
                    </td>
                    <td>
                        <a href="#" class="goto-line" data-line="${v.line}" title="Go to line ${v.line}"
                           style="color: var(--color-primary); text-decoration: none; cursor: pointer;">
                            ${v.line}
                        </a>
                    </td>
                    <td class="${severityClass}">${this._escapeHTML(v.ruleId || v.ruleName || '')}</td>
                    <td>${this._escapeHTML(v.message || '')}</td>
                    <td>${this._escapeHTML(v.suggestion || v.fix || '')}</td>
                </tr>
            `;
        }).join('');

        return `
            <table class="report-table">
                <thead>
                    <tr>
                        <th>Severity</th>
                        <th>Line</th>
                        <th>Rule</th>
                        <th>Message</th>
                        <th>Suggestion</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows}
                </tbody>
            </table>
        `;
    }

    /**
     * Renders a category breakdown as horizontal bars.
     * @param {object} byCategory - { categoryName: count }
     * @returns {string}
     */
    _renderCategoryBreakdown(byCategory) {
        if (!byCategory || Object.keys(byCategory).length === 0) {
            return '';
        }

        const categories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
        const maxCount = categories[0][1];

        const barsHTML = categories.map(([category, count], index) => {
            const color = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
            const widthPercent = maxCount > 0 ? Math.round((count / maxCount) * 100) : 0;

            return `
                <div style="display: flex; align-items: center; gap: var(--space-sm); margin-bottom: var(--space-xs);">
                    <span style="min-width: 120px; font-size: var(--text-xs); color: var(--color-text-muted); text-align: right;">
                        ${this._escapeHTML(category)}
                    </span>
                    <div style="flex: 1; height: 20px; background: var(--color-surface-variant); border-radius: var(--radius-full); overflow: hidden;">
                        <div style="width: ${widthPercent}%; height: 100%; background: ${color}; border-radius: var(--radius-full); transition: width var(--transition-slow); display: flex; align-items: center; justify-content: flex-end; padding-right: var(--space-xs);">
                            ${widthPercent > 15 ? `<span style="font-size: var(--text-xs); font-weight: 600; color: #fff;">${count}</span>` : ''}
                        </div>
                    </div>
                    ${widthPercent <= 15 ? `<span style="font-size: var(--text-xs); font-weight: 600; color: var(--color-text-muted);">${count}</span>` : ''}
                </div>
            `;
        }).join('');

        return `
            <div style="margin-top: var(--space-xl);">
                <h3 style="font-size: var(--text-sm); font-weight: 600; color: var(--color-text); margin-bottom: var(--space-md);">
                    Category Breakdown
                </h3>
                ${barsHTML}
            </div>
        `;
    }

    /**
     * Renders the per-rule breakdown table for the stats tab.
     * @param {Array} ruleResults
     * @returns {string}
     */
    _renderRuleBreakdownTable(ruleResults) {
        if (!ruleResults || ruleResults.length === 0) {
            return '';
        }

        const rows = ruleResults.map((r) => `
            <tr>
                <td>${this._escapeHTML(r.ruleId)}</td>
                <td style="font-variant-numeric: tabular-nums;">
                    <span style="color: ${r.violationCount > 0 ? 'var(--color-error)' : 'var(--color-success)'}; font-weight: 600;">
                        ${r.violationCount}
                    </span>
                </td>
                <td style="font-variant-numeric: tabular-nums; color: var(--color-text-muted);">
                    ${r.executionTimeMs.toFixed(2)}
                </td>
            </tr>
        `).join('');

        return `
            <div style="margin-top: var(--space-xl);">
                <h3 style="font-size: var(--text-sm); font-weight: 600; color: var(--color-text); margin-bottom: var(--space-md);">
                    Per-Rule Breakdown
                </h3>
                <table class="report-table">
                    <thead>
                        <tr>
                            <th>Rule ID</th>
                            <th>Violations</th>
                            <th>Time (ms)</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows}
                    </tbody>
                </table>
            </div>
        `;
    }

    /**
     * Renders a category bar chart using CSS widths for the stats tab.
     * @param {object} byCategory - { categoryName: count }
     * @returns {string}
     */
    _renderCategoryBarChart(byCategory) {
        if (!byCategory || Object.keys(byCategory).length === 0) {
            return '';
        }

        const categories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
        const total = categories.reduce((sum, [, count]) => sum + count, 0);

        if (total === 0) return '';

        const segmentsHTML = categories.map(([category, count], index) => {
            const color = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
            const widthPercent = Math.max((count / total) * 100, 2); // minimum 2% for visibility
            return `<div class="category-bar-segment" style="width: ${widthPercent}%; background-color: ${color};" title="${category}: ${count}">${count > 0 && widthPercent > 8 ? count : ''}</div>`;
        }).join('');

        const legendHTML = categories.map(([category, count], index) => {
            const color = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
            return `
                <div class="category-bar-legend-item">
                    <span class="category-bar-legend-swatch" style="background-color: ${color};"></span>
                    ${this._escapeHTML(category)} (${count})
                </div>
            `;
        }).join('');

        return `
            <div class="category-bar" style="margin-top: var(--space-xl);">
                <div class="category-bar-title">Category Distribution</div>
                <div class="category-bar-track">
                    ${segmentsHTML}
                </div>
                <div class="category-bar-legend">
                    ${legendHTML}
                </div>
            </div>
        `;
    }

    /**
     * Escapes HTML special characters to prevent XSS.
     * @param {string} str
     * @returns {string}
     */
    _escapeHTML(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }
}
