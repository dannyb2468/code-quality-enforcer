export function detectLanguage(code) {
    if (!code || !code.trim()) return null;

    const psScore = computePowerShellScore(code);
    const vbaScore = computeVbaScore(code);

    if (psScore === 0 && vbaScore === 0) return null;
    return psScore >= vbaScore ? 'powershell' : 'vba';
}

function computePowerShellScore(code) {
    let score = 0;
    const indicators = [
        { pattern: /\$[A-Za-z_]\w*/g, weight: 2 },
        { pattern: /\[CmdletBinding\(\)\]/gi, weight: 10 },
        { pattern: /\bparam\s*\(/gi, weight: 5 },
        { pattern: /\bfunction\s+\w+-\w+/gi, weight: 8 },
        { pattern: /\bWrite-(Output|Verbose|Error|Warning|Host|Information|Debug)\b/gi, weight: 5 },
        { pattern: /\btry\s*\{/gi, weight: 2 },
        { pattern: /\bcatch\s*(\[.+?\])?\s*\{/gi, weight: 3 },
        { pattern: /\b(Get|Set|New|Remove|Test|Invoke)-\w+/gi, weight: 4 },
        { pattern: /\|\s*(Where-Object|ForEach-Object|Select-Object|Sort-Object)\b/gi, weight: 6 },
        { pattern: /\.(SYNOPSIS|DESCRIPTION|PARAMETER|EXAMPLE)\b/g, weight: 8 },
        { pattern: /#Requires\s+-/g, weight: 10 },
        { pattern: /\[Parameter\s*\(/gi, weight: 6 },
        { pattern: /\[ValidateSet\s*\(/gi, weight: 6 },
        { pattern: /\$PSCmdlet\b/g, weight: 8 },
        { pattern: /\bImport-Module\b/gi, weight: 5 },
    ];
    for (const { pattern, weight } of indicators) {
        const matches = code.match(pattern);
        if (matches) score += matches.length * weight;
    }
    return score;
}

function computeVbaScore(code) {
    let score = 0;
    const indicators = [
        { pattern: /\bOption\s+Explicit\b/gi, weight: 10 },
        { pattern: /\bSub\s+\w+\s*\(/gi, weight: 5 },
        { pattern: /\bEnd\s+Sub\b/gi, weight: 5 },
        { pattern: /\bEnd\s+Function\b/gi, weight: 5 },
        { pattern: /\bDim\s+\w+\s+As\s+/gi, weight: 8 },
        { pattern: /\bOn\s+Error\s+(GoTo|Resume)/gi, weight: 10 },
        { pattern: /\bSet\s+\w+\s*=\s*Nothing\b/gi, weight: 8 },
        { pattern: /\bMsgBox\b/gi, weight: 6 },
        { pattern: /\bDoEvents\b/gi, weight: 6 },
        { pattern: /\b(Worksheets?|\.Range|\.Cells)\s*\(/gi, weight: 5 },
        { pattern: /\bPublic\s+(Sub|Function|Property)\b/gi, weight: 6 },
        { pattern: /\bPrivate\s+(Sub|Function|Property)\b/gi, weight: 6 },
        { pattern: /\bEnd\s+(If|With|Select|Property|Type)\b/gi, weight: 4 },
        { pattern: /\bByVal\s+\w+/gi, weight: 5 },
        { pattern: /\bByRef\s+\w+/gi, weight: 5 },
        { pattern: /\bAs\s+(String|Integer|Long|Double|Boolean|Variant|Object|Date)\b/gi, weight: 4 },
    ];
    for (const { pattern, weight } of indicators) {
        const matches = code.match(pattern);
        if (matches) score += matches.length * weight;
    }
    return score;
}
