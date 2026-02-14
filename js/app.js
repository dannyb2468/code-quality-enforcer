import { CodeFormatter } from './core/code-formatter.js';
import { detectLanguage } from './core/language-detector.js';

// UI imports
import { EditorManager, waitForMonaco } from './ui/editor-manager.js';
import { DiffViewer } from './ui/diff-viewer.js';
import { TabsController } from './ui/tabs-controller.js';
import { LanguageSelector } from './ui/language-selector.js';
import { ThemeToggle } from './ui/theme-toggle.js';
import { showToast } from './ui/toast-notification.js';

// Utility imports
import { debounce } from './utils/text-utils.js';
import { copyToClipboard } from './utils/export-utils.js';

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let editorManager = null;
let diffViewer = null;
let tabsController = null;
let languageSelector = null;
let formatter = null;
let lastFormattedCode = '';
let detectedLanguage = null;

// ---------------------------------------------------------------------------
// Sample Code
// ---------------------------------------------------------------------------
const SAMPLE_PS = `function Fetch-UserData {
    $password = "SuperSecret123!"
    $apiKey = "sk-abc123def456ghi789"

    Write-Host "Fetching user data..."
    $users = Get-ADUser -Filter *

    $users | ForEach-Object {
        $name = $_.Name
        Write-Host "Processing $name"
    }
}

function delete-OldFiles {
    param(
        $path,
        $days
    )

    $cutoff = (Get-Date).AddDays(-$days)
    Get-ChildItem $path | Where-Object { $_.LastWriteTime -lt $cutoff } | Remove-Item
}

function Get-ServerStatus {
    $Result_Data = Invoke-RestMethod -Uri "https://api.example.com/status"
    $TotalCount = $Result_Data.Length
    return $TotalCount
}
`;

const SAMPLE_VBA = `sub processdata()
    password = "admin123"
    connStr = "Provider=SQLOLEDB;Data Source=myServer;"

    x = 10
    y = 20
dim result

result = x + y
    msgbox "Result: " & result

on error resume next
dim ws as worksheet
set ws = worksheets("Data")
ws.Range("A1").Value = result
end sub

function calculate(byval intNum1, byval intNum2)
calculate = intNum1 + intNum2
end function

sub ExportReport()
dim FileName as string
dim RowIndex as integer, RecordName
dim TOTAL_COUNT as long

for RowIndex = 1 to 100
RecordName = Cells(RowIndex, 1).Value
if RecordName <> "" then
debug.print RecordName
end if
next RowIndex

select case TOTAL_COUNT
case 0
debug.print "None"
case 1 to 10
debug.print "Few"
case else
debug.print "Many"
end select
end sub
`;

// ---------------------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
    try {
        await waitForMonaco();
        initializeApp();
    } catch (err) {
        console.error('Failed to load Monaco Editor:', err);
        showToast('Failed to load code editor. Please refresh the page.', 'error', 5000);
    }
});

function initializeApp() {
    // Core
    formatter = new CodeFormatter({ indentSize: 4 });

    // UI
    editorManager = new EditorManager('editor-container', 'formatted-container');
    diffViewer = new DiffViewer('diff-container');
    tabsController = new TabsController('output-tabs');
    languageSelector = new LanguageSelector('language-select', onLanguageChange);
    new ThemeToggle('theme-toggle');

    // Wire up buttons
    document.getElementById('format-btn').addEventListener('click', runFormat);
    document.getElementById('btn-clear').addEventListener('click', clearAll);
    document.getElementById('btn-sample-ps').addEventListener('click', () => loadSample('powershell'));
    document.getElementById('btn-sample-vba').addEventListener('click', () => loadSample('vba'));
    document.getElementById('btn-copy').addEventListener('click', handleCopy);
    document.getElementById('btn-download').addEventListener('click', handleDownload);

    // Auto-detect language on input change
    editorManager.onContentChange(debounce(autoDetect, 500));

    // Re-layout editors when switching tabs
    tabsController.onTabChange((tab) => {
        setTimeout(() => {
            if (tab === 'formatted') editorManager.layout();
            if (tab === 'diff') diffViewer.layout();
        }, 50);
    });

    // Keyboard shortcut: Ctrl+Enter / Cmd+Enter to format
    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            runFormat();
        }
    });
}

// ---------------------------------------------------------------------------
// Core Actions
// ---------------------------------------------------------------------------
function autoDetect() {
    const code = editorManager.getInputValue();
    if (!code.trim()) {
        detectedLanguage = null;
        languageSelector.hideDetectedBadge();
        return;
    }

    const lang = detectLanguage(code);
    if (lang && languageSelector.getLanguage() === 'auto') {
        detectedLanguage = lang;
        editorManager.setLanguageMode(lang);
        languageSelector.showDetectedBadge();
    }
}

function getEffectiveLanguage() {
    const selected = languageSelector.getLanguage();
    if (selected && selected !== 'auto') return selected;
    return detectedLanguage || detectLanguage(editorManager.getInputValue());
}

function onLanguageChange(lang) {
    if (lang && lang !== 'auto') {
        editorManager.setLanguageMode(lang);
        languageSelector.hideDetectedBadge();
        detectedLanguage = null;
    } else {
        autoDetect();
    }
}

function runFormat() {
    const code = editorManager.getInputValue();
    if (!code.trim()) {
        showToast('Paste some code first.', 'info');
        return;
    }

    const language = getEffectiveLanguage();
    if (!language) {
        showToast('Could not detect language. Please select PowerShell or VBA.', 'error');
        return;
    }

    const startTime = performance.now();

    // Format code
    lastFormattedCode = formatter.format(code, language);

    const elapsed = performance.now() - startTime;

    // Update output editor
    editorManager.setOutputValue(lastFormattedCode, language);

    // Update diff view
    diffViewer.show(code, lastFormattedCode, language);

    // Update footer
    document.getElementById('footer-info').textContent =
        `${language === 'powershell' ? 'PowerShell' : 'VBA'} — formatted`;
    document.getElementById('footer-time').textContent =
        `${elapsed.toFixed(1)}ms`;

    // Switch to formatted tab
    tabsController.activate('formatted');

    // Check if anything changed
    if (code === lastFormattedCode) {
        showToast('Code is already formatted!', 'success');
    } else {
        const linesBefore = code.split('\n').length;
        const linesAfter = lastFormattedCode.split('\n').length;
        showToast(
            `Formatted! ${linesAfter} lines (${linesAfter >= linesBefore ? '+' : ''}${linesAfter - linesBefore})`,
            'success',
            2500
        );
    }
}

function clearAll() {
    editorManager.setInputValue('', 'plaintext');
    editorManager.setOutputValue('', 'plaintext');
    lastFormattedCode = '';
    detectedLanguage = null;
    languageSelector.hideDetectedBadge();
    tabsController.activate('formatted');
    document.getElementById('footer-info').textContent = 'Paste code & click Format';
    document.getElementById('footer-time').textContent = '';
    showToast('Cleared.', 'info', 1500);
}

function loadSample(language) {
    const code = language === 'powershell' ? SAMPLE_PS : SAMPLE_VBA;
    editorManager.setInputValue(code, language);
    languageSelector.setLanguage(language);
    languageSelector.hideDetectedBadge();
    detectedLanguage = null;
    showToast(`Loaded sample ${language === 'powershell' ? 'PowerShell' : 'VBA'} code.`, 'info', 2000);
}

async function handleCopy() {
    const textToCopy = lastFormattedCode || editorManager.getInputValue();

    if (!textToCopy) {
        showToast('Nothing to copy.', 'info');
        return;
    }

    const ok = await copyToClipboard(textToCopy);
    showToast(ok ? 'Copied to clipboard!' : 'Failed to copy.', ok ? 'success' : 'error');
}

function handleDownload() {
    if (!lastFormattedCode) {
        showToast('Format your code first.', 'info');
        return;
    }

    const language = getEffectiveLanguage();
    const ext = language === 'powershell' ? '.ps1' : '.bas';
    const filename = `formatted-code${ext}`;

    const blob = new Blob([lastFormattedCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast(`Downloaded ${filename}`, 'success');
}
