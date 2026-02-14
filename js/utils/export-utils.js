export async function copyToClipboard(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            return true;
        } catch {
            return false;
        } finally {
            document.body.removeChild(textarea);
        }
    }
}

export function downloadAsFile(content, filename, mimeType = 'text/plain') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

export function exportReportAsJson(analysisResult) {
    const json = JSON.stringify(analysisResult, null, 2);
    downloadAsFile(json, 'code-quality-report.json', 'application/json');
}

export function exportReportAsHtml(analysisResult) {
    const html = `<!DOCTYPE html>
<html><head><title>Code Quality Report</title>
<style>
body{font-family:system-ui,sans-serif;max-width:900px;margin:0 auto;padding:20px;background:#1a1a2e;color:#e0e0e0}
h1{color:#3b82f6}
table{width:100%;border-collapse:collapse;margin-top:16px}
th,td{text-align:left;padding:8px 12px;border-bottom:1px solid #333}
th{background:#252540;position:sticky;top:0}
.error{color:#ef4444;font-weight:bold}
.warning{color:#f59e0b}
.info{color:#06b6d4}
.suggestion{color:#9ca3af}
.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px}
.card{background:#252540;border-radius:8px;padding:16px;text-align:center}
.card .value{font-size:2em;font-weight:bold;color:#3b82f6}
.card .label{font-size:0.85em;color:#9ca3af;margin-top:4px}
</style></head><body>
<h1>Code Quality Report</h1>
<p>Language: ${analysisResult.language} | Analyzed in ${analysisResult.executionTimeMs?.toFixed(1) || '?'}ms</p>
<div class="summary">
<div class="card"><div class="value">${analysisResult.totalViolations}</div><div class="label">Total Issues</div></div>
<div class="card"><div class="value error">${analysisResult.summary.bySeverity.error || 0}</div><div class="label">Errors</div></div>
<div class="card"><div class="value warning">${analysisResult.summary.bySeverity.warning || 0}</div><div class="label">Warnings</div></div>
<div class="card"><div class="value info">${analysisResult.summary.bySeverity.info || 0}</div><div class="label">Info</div></div>
</div>
<table>
<thead><tr><th>Severity</th><th>Line</th><th>Rule</th><th>Message</th></tr></thead>
<tbody>
${analysisResult.violations.map(v => `<tr><td class="${v.severity}">${v.severity.toUpperCase()}</td><td>${v.line}</td><td>${v.ruleId}</td><td>${escapeHtml(v.message)}</td></tr>`).join('\n')}
</tbody></table>
</body></html>`;
    downloadAsFile(html, 'code-quality-report.html', 'text/html');
}

function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
