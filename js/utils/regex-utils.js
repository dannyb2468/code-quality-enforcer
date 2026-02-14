export function safeMatch(line, pattern) {
    try {
        const regex = new RegExp(pattern.source, pattern.flags);
        return regex.exec(line);
    } catch {
        return null;
    }
}

export function matchAll(line, pattern) {
    const results = [];
    const regex = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');
    let match;
    while ((match = regex.exec(line)) !== null) {
        results.push(match);
        if (!regex.global) break;
    }
    return results;
}

export function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
