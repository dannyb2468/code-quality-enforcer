/**
 * PowerShell Rules — Barrel Index
 *
 * Importing this module triggers side-effect registration of all PowerShell
 * lint rules with the shared ruleRegistry. Import this file once at
 * application startup to make every PS rule available for analysis.
 */

import './ps-approved-verbs.js';
import './ps-naming-conventions.js';
import './ps-error-handling.js';
import './ps-comment-help.js';
import './ps-no-hardcoded-creds.js';
import './ps-no-write-host.js';
import './ps-parameter-block.js';
