// PowerShell Approved Verbs - Based on official Microsoft documentation
// https://learn.microsoft.com/en-us/powershell/scripting/developer/cmdlet/approved-verbs-for-windows-powershell-commands
//
// All cmdlet verb-noun pairs should use verbs from this approved list.
// Using unapproved verbs triggers Import-Module warnings and reduces discoverability.

/**
 * Complete list of Microsoft-approved PowerShell verbs organized by category.
 * Each category groups verbs by their intended semantic purpose.
 */
export const APPROVED_VERBS_BY_CATEGORY = {
    Common: [
        'Add', 'Clear', 'Close', 'Copy', 'Enter', 'Exit', 'Find', 'Format', 'Get',
        'Hide', 'Join', 'Lock', 'Move', 'New', 'Open', 'Optimize', 'Pop', 'Push',
        'Redo', 'Remove', 'Rename', 'Reset', 'Resize', 'Search', 'Select', 'Set',
        'Show', 'Skip', 'Split', 'Step', 'Switch', 'Undo', 'Unlock', 'Watch'
    ],
    Communications: [
        'Connect', 'Disconnect', 'Read', 'Receive', 'Send', 'Write'
    ],
    Data: [
        'Backup', 'Checkpoint', 'Compare', 'Compress', 'Convert', 'ConvertFrom',
        'ConvertTo', 'Dismount', 'Edit', 'Expand', 'Export', 'Group', 'Import',
        'Initialize', 'Limit', 'Merge', 'Mount', 'Out', 'Publish', 'Restore',
        'Save', 'Sync', 'Unpublish', 'Update'
    ],
    Diagnostic: [
        'Debug', 'Measure', 'Ping', 'Repair', 'Resolve', 'Test', 'Trace'
    ],
    Lifecycle: [
        'Approve', 'Assert', 'Build', 'Complete', 'Confirm', 'Deny', 'Deploy',
        'Disable', 'Enable', 'Install', 'Invoke', 'Register', 'Request', 'Restart',
        'Resume', 'Start', 'Stop', 'Submit', 'Suspend', 'Uninstall', 'Unregister', 'Wait'
    ],
    Security: [
        'Block', 'Grant', 'Protect', 'Revoke', 'Unblock', 'Unprotect'
    ],
    Other: [
        'Use'
    ]
};

/**
 * Flat array of all approved verbs across every category.
 * Useful for quick membership checks.
 */
export const APPROVED_VERBS = Object.values(APPROVED_VERBS_BY_CATEGORY).flat();

/**
 * Maps commonly used unapproved verbs to their recommended approved alternatives.
 * When an unapproved verb is detected, the linter can suggest the mapped replacement.
 *
 * For example:
 *   "Delete-Item" -> suggest "Remove-Item"
 *   "Create-User" -> suggest "New-User"
 */
export const VERB_SYNONYMS = {
    // Remove synonyms
    'Delete': 'Remove',
    'Destroy': 'Remove',
    'Eliminate': 'Remove',
    'Erase': 'Remove',

    // New synonyms
    'Create': 'New',
    'Make': 'New',
    'Generate': 'New',
    'Allocate': 'New',

    // Set synonyms
    'Modify': 'Set',
    'Change': 'Set',
    'Configure': 'Set',
    'Assign': 'Set',
    'Put': 'Set',

    // Get synonyms
    'Retrieve': 'Get',
    'Fetch': 'Get',
    'Obtain': 'Get',
    'Acquire': 'Get',
    'List': 'Get',

    // Show / Write synonyms
    'Display': 'Show',
    'Print': 'Write',

    // Invoke / Start synonyms
    'Execute': 'Invoke',
    'Run': 'Invoke',
    'Launch': 'Start',
    'Begin': 'Start',

    // Stop synonyms
    'Terminate': 'Stop',
    'Kill': 'Stop',
    'Halt': 'Stop',
    'End': 'Stop',

    // Test synonyms
    'Verify': 'Test',
    'Validate': 'Test',
    'Check': 'Test',

    // Data verb synonyms
    'Store': 'Save',
    'Extract': 'Export',
    'Load': 'Import',
    'Refresh': 'Update',
    'Reload': 'Update',
};
