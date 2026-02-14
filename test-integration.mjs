import { CodeFormatter } from './js/core/code-formatter.js';
import { detectLanguage } from './js/core/language-detector.js';

const formatter = new CodeFormatter({ indentSize: 4 });
let errors = 0;

function check(desc, condition) {
    if (condition) {
        console.log(`  ✓ ${desc}`);
    } else {
        console.log(`  ✗ FAIL: ${desc}`);
        errors++;
    }
}

// =========================================================================
// Test 1: VBA Formatting (indentation, keywords, casing, spacing)
// =========================================================================
console.log('=== VBA FORMATTING ===\n');

const uglyVba = `sub processdata()
    password="admin123"
    connStr="Provider=SQLOLEDB;Data Source=myServer;"

    x=10
    y=20
dim result

result=x+y
    msgbox "Result: " & result

on error resume next
dim ws as worksheet
set ws = worksheets("Data")
ws.Range("A1").Value=result
end sub

function calculate(byval intNum1,byval intNum2)
calculate=intNum1+intNum2
end function

sub ExportReport()
dim FileName as string
dim RowIndex as integer,RecordName
dim TOTAL_COUNT as long

for RowIndex=1 to 100
RecordName=Cells(RowIndex,1).Value
if RecordName<>"" then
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
end sub`;

const formattedVba = formatter.format(uglyVba, 'vba');
console.log(formattedVba);

const vbaLines = formattedVba.split('\n');
console.log('Verification:');

// Indentation
check('Sub body is indented', vbaLines.some(l => l.startsWith('    ') && /password|connStr|result/i.test(l)));
check('End Sub not indented', vbaLines.some(l => /^End Sub$/i.test(l.trim()) && !l.startsWith('    ')));
check('For body is double-indented', vbaLines.some(l => /^\s{8}/.test(l) && /Cells|recordName/i.test(l)));
check('If body is triple-indented', vbaLines.some(l => /^\s{12}/.test(l) && /Debug/i.test(l)));
check('Case is indented inside Select', vbaLines.some(l => /^\s{8}Case\b/i.test(l)));

// Keyword normalization
check('End Sub proper case', formattedVba.includes('End Sub'));
check('End Function proper case', formattedVba.includes('End Function'));
check('Dim capitalized', formattedVba.includes('Dim '));
check('ByVal proper case', formattedVba.includes('ByVal'));

// Procedure PascalCase
check('processdata → Processdata', formattedVba.includes('Sub Processdata') || formattedVba.includes('Sub ProcessData'));
check('calculate → Calculate', formattedVba.includes('Function Calculate'));

// Variable camelCase
check('FileName → fileName', formattedVba.includes('fileName'));
check('RowIndex → rowIndex', formattedVba.includes('rowIndex'));
check('TOTAL_COUNT → totalCount', formattedVba.includes('totalCount'));

// Operator spacing
check('result=x+y → result = x + y', formattedVba.includes('result = x + y'));
check('x=10 → x = 10', formattedVba.includes('x = 10'));
check('RecordName<>"" spaced', /recordName <> ""/.test(formattedVba) || /recordName <> ""/.test(formattedVba));

// Comma spacing
check('intNum1,intNum2 → intNum1, intNum2', /intNum1, ByVal intNum2/i.test(formattedVba));
check('RowIndex,1 → rowIndex, 1', /rowIndex, 1/.test(formattedVba));


// =========================================================================
// Test 2: PowerShell Formatting (CmdletBinding, param, spacing, camelCase)
// =========================================================================
console.log('\n\n=== POWERSHELL FORMATTING ===\n');

const uglyPs = `function Get-UserData {
    $Result_Data=Invoke-RestMethod -Uri "https://api.example.com/status"
    $TotalCount=$Result_Data.Length

    if ($TotalCount -gt 0) {
        foreach ($Item in $Result_Data) {
            Write-Output $Item.Name
        }
    }
}

function Remove-OldFiles($Path,$Days) {
    $cutoff=(Get-Date).AddDays(-$Days)
    Get-ChildItem $Path | Where-Object { $_.LastWriteTime -lt $cutoff } | Remove-Item
}

function Test-Connection {
    [CmdletBinding()]
    param(
        $ComputerName
    )

    Test-NetConnection -ComputerName $ComputerName
}`;

const formattedPs = formatter.format(uglyPs, 'powershell');
console.log(formattedPs);

console.log('Verification:');

// CmdletBinding injection
check('Get-UserData gets [CmdletBinding()]', formattedPs.includes('[CmdletBinding()]'));
check('Get-UserData gets param()', /function Get-UserData[\s\S]*?\[CmdletBinding\(\)\][\s\S]*?param\(\)/.test(formattedPs));

// Inline params converted to param block
check('Remove-OldFiles inline params → param block', /function Remove-OldFiles[\s\S]*?param\([\s\S]*?\$Path[\s\S]*?\$Days[\s\S]*?\)/.test(formattedPs));
check('Remove-OldFiles no inline parens', !formattedPs.includes('Remove-OldFiles($'));

// Existing CmdletBinding left alone
check('Test-Connection keeps existing CmdletBinding', (formattedPs.match(/\[CmdletBinding\(\)\]/g) || []).length >= 3);

// camelCase
check('$Result_Data → $resultData', formattedPs.includes('$resultData'));
check('$TotalCount → $totalCount', formattedPs.includes('$totalCount'));
check('$Item → $item', formattedPs.includes('$item'));

// Operator spacing
check('$Result_Data=... spaced → $resultData = ', formattedPs.includes('$resultData = '));
check('$cutoff=(Get-Date) spaced', formattedPs.includes('$cutoff = '));

// Comma spacing
check('$Path,$Days → $Path, $Days in param', /\$Path,\s*$/m.test(formattedPs));


// =========================================================================
// Test 3: Language Detection
// =========================================================================
console.log('\n\n=== LANGUAGE DETECTION ===\n');
check('Detects PowerShell', detectLanguage(uglyPs) === 'powershell');
check('Detects VBA', detectLanguage(uglyVba) === 'vba');


// =========================================================================
// Test 4: Edge cases
// =========================================================================
console.log('\n\n=== EDGE CASES ===\n');

// Strings should NOT be modified
const stringTest = formatter.format('$x="hello=world"\n$y = "a,b,c"', 'powershell');
check('String content preserved (=)', stringTest.includes('"hello=world"'));
check('String content preserved (,)', stringTest.includes('"a,b,c"'));

// VBA string with equals sign
const vbaStringTest = formatter.format('Dim x As String\nx = "key=value"', 'vba');
check('VBA string content preserved', vbaStringTest.includes('"key=value"'));


// =========================================================================
// Summary
// =========================================================================
console.log(`\n${'='.repeat(60)}`);
if (errors === 0) {
    console.log('ALL TESTS PASSED');
} else {
    console.log(`${errors} TEST(S) FAILED`);
    process.exit(1);
}
