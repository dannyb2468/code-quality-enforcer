/**
 * toast-notification.js
 * Simple toast notification system with stacking support.
 */

/** @type {HTMLElement|null} Shared container for all toasts. */
let toastContainer = null;

/**
 * Ensures the fixed-position toast container exists in the DOM.
 * @returns {HTMLElement}
 */
function getToastContainer() {
    if (toastContainer && document.body.contains(toastContainer)) {
        return toastContainer;
    }

    toastContainer = document.createElement('div');
    toastContainer.className = 'toast-container';
    Object.assign(toastContainer.style, {
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        display: 'flex',
        flexDirection: 'column-reverse',
        gap: '8px',
        zIndex: '9999',
        pointerEvents: 'none'
    });
    document.body.appendChild(toastContainer);
    return toastContainer;
}

/**
 * Returns the background color for a given toast type.
 * @param {string} type
 * @returns {string}
 */
function getToastColor(type) {
    switch (type) {
        case 'success':
            return 'var(--color-success, #22c55e)';
        case 'error':
            return 'var(--color-error, #ef4444)';
        case 'info':
        default:
            return 'var(--color-info, #06b6d4)';
    }
}

/**
 * Returns an icon character for a given toast type.
 * @param {string} type
 * @returns {string}
 */
function getToastIcon(type) {
    switch (type) {
        case 'success':
            return '\u2714'; // checkmark
        case 'error':
            return '\u2718'; // cross
        case 'info':
        default:
            return '\u2139'; // info
    }
}

/**
 * Injects the toast animation keyframes if not already present.
 */
let stylesInjected = false;
function injectStyles() {
    if (stylesInjected) return;
    stylesInjected = true;

    const style = document.createElement('style');
    style.textContent = `
        @keyframes toast-slide-in {
            from {
                transform: translateX(100%);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
        @keyframes toast-slide-out {
            from {
                transform: translateX(0);
                opacity: 1;
            }
            to {
                transform: translateX(100%);
                opacity: 0;
            }
        }
    `;
    document.head.appendChild(style);
}

/**
 * Shows a toast notification.
 *
 * @param {string} message  - The message to display
 * @param {string} [type='info'] - Toast type: 'success' | 'error' | 'info'
 * @param {number} [duration=3000] - Milliseconds before auto-dismiss
 */
export function showToast(message, type = 'info', duration = 3000) {
    injectStyles();

    const container = getToastContainer();

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    Object.assign(toast.style, {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '12px 20px',
        borderRadius: '8px',
        backgroundColor: 'var(--color-surface, #1c1e2b)',
        border: `1px solid ${getToastColor(type)}`,
        color: 'var(--color-text, #e4e6f0)',
        fontSize: '13px',
        fontFamily: 'var(--font-sans, sans-serif)',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.4)',
        pointerEvents: 'auto',
        cursor: 'pointer',
        maxWidth: '380px',
        wordBreak: 'break-word',
        animation: 'toast-slide-in 300ms ease forwards'
    });

    const icon = document.createElement('span');
    icon.textContent = getToastIcon(type);
    icon.style.color = getToastColor(type);
    icon.style.fontSize = '16px';
    icon.style.flexShrink = '0';

    const text = document.createElement('span');
    text.textContent = message;
    text.style.flex = '1';

    toast.appendChild(icon);
    toast.appendChild(text);

    // Click to dismiss early
    toast.addEventListener('click', () => {
        dismissToast(toast);
    });

    container.appendChild(toast);

    // Auto-dismiss after duration
    const timeoutId = setTimeout(() => {
        dismissToast(toast);
    }, duration);

    // Store the timeout so we can clear it on manual dismiss
    toast._timeoutId = timeoutId;
}

/**
 * Dismisses a toast element with a slide-out animation.
 * @param {HTMLElement} toast
 */
function dismissToast(toast) {
    if (!toast || !toast.parentElement) return;

    // Clear the auto-dismiss timeout if still pending
    if (toast._timeoutId) {
        clearTimeout(toast._timeoutId);
        toast._timeoutId = null;
    }

    toast.style.animation = 'toast-slide-out 250ms ease forwards';
    toast.addEventListener('animationend', () => {
        if (toast.parentElement) {
            toast.parentElement.removeChild(toast);
        }
    }, { once: true });
}
