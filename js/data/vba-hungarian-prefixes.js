// VBA Hungarian Notation Prefix Reference
//
// Hungarian notation is a naming convention where a prefix on the variable name
// indicates its data type or intended purpose. While controversial in many modern
// languages, it remains a widely adopted standard in VBA/VB6 codebases where the
// IDE provides limited type inference support.

/**
 * Standard Hungarian notation prefixes for VBA variable naming.
 *
 * Maps each lowercase prefix to the VBA data type or object type it represents.
 * Used by the linter to:
 *   - Verify that prefixed variables match their declared types
 *   - Suggest appropriate prefixes when variables lack them
 *   - Flag mismatches between prefix and actual type
 */
export const HUNGARIAN_PREFIXES = {
    // Primitive data types
    'str': 'String',
    'int': 'Integer',
    'lng': 'Long',
    'dbl': 'Double',
    'sng': 'Single',
    'bln': 'Boolean',
    'byt': 'Byte',
    'cur': 'Currency',
    'dat': 'Date',

    // Generic object types
    'obj': 'Object',
    'var': 'Variant',
    'col': 'Collection',
    'dic': 'Dictionary',
    'arr': 'Array',

    // Excel object model types
    'ws': 'Worksheet',
    'wb': 'Workbook',
    'rng': 'Range',
    'cel': 'Range (cell)',

    // UserForm control types
    'frm': 'Form',
    'ctl': 'Control',
    'cmd': 'CommandButton',
    'txt': 'TextBox',
    'lbl': 'Label',
    'lst': 'ListBox',
    'cmb': 'ComboBox',
    'chk': 'CheckBox',
    'opt': 'OptionButton',
    'pic': 'PictureBox',
    'btn': 'Button',
    'tbl': 'Table',
};

/**
 * Scope-level prefixes for module-level variable naming in VBA.
 *
 * These prefixes indicate the visibility/scope of a variable rather than
 * its data type, and are typically combined with a Hungarian type prefix.
 *
 * Example:
 *   Dim g_strUserName As String   ' Global/Public module-level String
 *   Dim m_intCounter As Integer   ' Private module-level Integer
 */
export const VBA_SCOPE_PREFIXES = {
    'g_': 'Global/Public module-level variable',
    'm_': 'Private module-level variable',
    'p_': 'Parameter (sometimes used)',
};
