/**
 * severity.js
 * Defines severity levels for rule violations in the Code Quality & Standards Enforcer.
 */

/**
 * Severity level constants.
 * Used by rules to classify the importance of each violation.
 */
export const SEVERITY = Object.freeze({
    ERROR: 'error',
    WARNING: 'warning',
    INFO: 'info',
    SUGGESTION: 'suggestion'
});

/**
 * Ordering of severity levels from most severe to least severe.
 * Used for sorting violations so that errors appear first and suggestions last.
 */
export const SEVERITY_ORDER = Object.freeze([
    SEVERITY.ERROR,
    SEVERITY.WARNING,
    SEVERITY.INFO,
    SEVERITY.SUGGESTION
]);

/**
 * Display-friendly labels and icon characters for each severity level.
 * Each entry contains a human-readable `label` and an `icon` string (emoji).
 */
export const SEVERITY_LABELS = Object.freeze({
    [SEVERITY.ERROR]: {
        label: 'Error',
        icon: '\u274C'  // red X
    },
    [SEVERITY.WARNING]: {
        label: 'Warning',
        icon: '\u26A0\uFE0F'  // warning sign
    },
    [SEVERITY.INFO]: {
        label: 'Info',
        icon: '\u2139\uFE0F'  // information
    },
    [SEVERITY.SUGGESTION]: {
        label: 'Suggestion',
        icon: '\uD83D\uDCA1'  // light bulb
    }
});
