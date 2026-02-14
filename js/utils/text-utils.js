export function splitLines(text) {
    return text.split(/\r?\n/);
}

export function countIndent(line, indentChar = ' ') {
    let count = 0;
    for (const ch of line) {
        if (ch === indentChar) count++;
        else if (ch === '\t') count += 4;
        else break;
    }
    return count;
}

export function lineRange(lines, startLine, endLine) {
    return lines.slice(startLine - 1, endLine);
}

export function debounce(fn, delay) {
    let timer = null;
    return function (...args) {
        clearTimeout(timer);
        timer = setTimeout(() => fn.apply(this, args), delay);
    };
}
