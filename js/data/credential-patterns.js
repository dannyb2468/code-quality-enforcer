// Credential Detection Patterns
//
// Regex patterns for identifying hardcoded credentials, secrets, and sensitive
// connection information in source code. Each pattern includes a severity level
// to distinguish between definite leaks (error) and suspicious constructs (warning).
//
// These patterns are intentionally broad to minimize false negatives. Consumers
// should apply contextual filtering (e.g., ignoring test fixtures, example files)
// to reduce false positives in their specific environment.

/**
 * @typedef {Object} CredentialPattern
 * @property {string}  id       - Unique identifier for the pattern rule
 * @property {RegExp}  pattern  - Regular expression to match against source lines
 * @property {string}  message  - Human-readable description of what was detected
 * @property {'error'|'warning'} severity - How critical the finding is
 */

/** @type {CredentialPattern[]} */
export const CREDENTIAL_PATTERNS = [
    // -----------------------------------------------------------------------
    // Hardcoded passwords
    // -----------------------------------------------------------------------
    {
        id: 'hardcoded-password',
        pattern: /(?:password|passwd|pwd)\s*[=:]\s*["'][^"']{2,}["']/i,
        message: 'Hardcoded password detected. Store credentials in a secure vault or environment variable.',
        severity: 'error'
    },

    // -----------------------------------------------------------------------
    // API keys
    // -----------------------------------------------------------------------
    {
        id: 'hardcoded-api-key',
        pattern: /(?:api[_-]?key|apikey)\s*[=:]\s*["'][^"']{8,}["']/i,
        message: 'Hardcoded API key detected. Use a secrets manager or environment variable instead.',
        severity: 'error'
    },

    // -----------------------------------------------------------------------
    // Connection strings
    // -----------------------------------------------------------------------
    {
        id: 'hardcoded-connection-string',
        pattern: /(?:connection[_-]?string|connstr|conn[_-]?str)\s*[=:]\s*["'][^"']{10,}["']/i,
        message: 'Hardcoded connection string detected. Move connection strings to a secure configuration source.',
        severity: 'error'
    },

    // -----------------------------------------------------------------------
    // Bearer / Authorization tokens
    // -----------------------------------------------------------------------
    {
        id: 'bearer-token',
        pattern: /["']Bearer\s+[A-Za-z0-9\-._~+/]+=*["']/,
        message: 'Hardcoded Bearer token detected. Tokens should be retrieved at runtime from a secure source.',
        severity: 'error'
    },
    {
        id: 'authorization-header',
        pattern: /(?:authorization|auth[_-]?token)\s*[=:]\s*["'][^"']{8,}["']/i,
        message: 'Hardcoded authorization header or token detected. Use a secure token provider.',
        severity: 'error'
    },

    // -----------------------------------------------------------------------
    // AWS Access Key IDs
    // -----------------------------------------------------------------------
    {
        id: 'aws-access-key',
        pattern: /(?:^|[^A-Za-z0-9])AKIA[0-9A-Z]{16}(?:[^A-Za-z0-9]|$)/,
        message: 'AWS Access Key ID detected. Rotate the key immediately and use IAM roles or environment variables.',
        severity: 'error'
    },

    // -----------------------------------------------------------------------
    // Generic secrets and private keys
    // -----------------------------------------------------------------------
    {
        id: 'hardcoded-secret',
        pattern: /(?:secret|secret[_-]?key)\s*[=:]\s*["'][^"']{8,}["']/i,
        message: 'Hardcoded secret detected. Secrets must never be stored in source code.',
        severity: 'error'
    },
    {
        id: 'hardcoded-private-key',
        pattern: /(?:private[_-]?key)\s*[=:]\s*["'][^"']{8,}["']/i,
        message: 'Hardcoded private key value detected. Store private keys in a secure key store.',
        severity: 'error'
    },
    {
        id: 'pem-private-key-block',
        pattern: /-----BEGIN\s(?:RSA\s)?PRIVATE\sKEY-----/,
        message: 'Embedded PEM private key block detected. Private keys must not be committed to source control.',
        severity: 'error'
    },

    // -----------------------------------------------------------------------
    // SQL SA / admin passwords
    // -----------------------------------------------------------------------
    {
        id: 'sql-sa-password',
        pattern: /(?:User\s*Id|uid)\s*=\s*(?:sa|admin)\b/i,
        message: 'SQL SA or admin account referenced in connection string. Use Windows Authentication or a secrets manager.',
        severity: 'error'
    },
    {
        id: 'sql-password-inline',
        pattern: /(?:Password|Pwd)\s*=\s*["'][^"']{2,}["']/i,
        message: 'Password embedded in SQL connection string. Externalize credentials to a secure configuration.',
        severity: 'warning'
    },

    // -----------------------------------------------------------------------
    // ODBC embedded credentials (DSN=...;Uid=...;Pwd=...)
    // -----------------------------------------------------------------------
    {
        id: 'odbc-embedded-credentials',
        pattern: /DSN\s*=\s*[^;]+;[^;]*(?:Uid|User\s*Id)\s*=\s*[^;]+;[^;]*(?:Pwd|Password)\s*=\s*[^;]+/i,
        message: 'ODBC connection string with embedded credentials detected. Use a DSN configured with Windows Authentication or a secure credential store.',
        severity: 'error'
    },

    // -----------------------------------------------------------------------
    // Generic token assignments (lower confidence, so warning)
    // -----------------------------------------------------------------------
    {
        id: 'generic-token',
        pattern: /(?:token|access[_-]?token|refresh[_-]?token)\s*[=:]\s*["'][^"']{8,}["']/i,
        message: 'Possible hardcoded token detected. Verify this is not a real credential.',
        severity: 'warning'
    },

    // -----------------------------------------------------------------------
    // Client secrets (OAuth / app registrations)
    // -----------------------------------------------------------------------
    {
        id: 'client-secret',
        pattern: /(?:client[_-]?secret)\s*[=:]\s*["'][^"']{8,}["']/i,
        message: 'Hardcoded client secret detected. Use a secure vault for OAuth client secrets.',
        severity: 'error'
    },
];
