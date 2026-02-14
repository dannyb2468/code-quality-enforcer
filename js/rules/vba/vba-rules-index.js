/**
 * VBA Rules — Barrel Index
 *
 * Importing this file triggers the self-registration of every VBA rule
 * with the global ruleRegistry. Consumers only need:
 *
 *   import './rules/vba/vba-rules-index.js';
 *
 * to activate all VBA linting rules.
 */

import './vba-option-explicit.js';
import './vba-error-handling.js';
import './vba-naming-conventions.js';
import './vba-no-hardcoded-creds.js';
import './vba-variable-declarations.js';
