/**
 * Leichtgewichtiger, deterministischer Wort-Diff (LCS) für das Admin-Review.
 * Keine externen Abhängigkeiten, kompatibel mit Browser & Node/Vitest.
 */

export interface WordDiffPart {
  type: 'same' | 'added' | 'removed';
  value: string;
}

const MAX_TOKENS = 450;

/**
 * Zerlegt Text in Wort-, Zeilenumbruch- und Whitespace-Tokens, damit der
 * Inline-Diff Satzzeichen und Leerzeichen sauber erhält.
 */
function tokenize(text: string): string[] {
  return text.match(/\r?\n|\s+|[^\s]+/g) ?? [];
}

/**
 * Entscheidet, ob ein Inline-Wort-Diff sinnvoller ist als ein kompakter
 * `Vorher → Nachher`-Block (z. B. bei längeren Texten oder Mehrzeilern).
 */
export function shouldUseWordDiff(before: string, after: string): boolean {
  const b = before.trim();
  const a = after.trim();
  if (!b || !a || b === a) return false;
  if (b.includes('\n') || a.includes('\n')) return true;
  if (b.length >= 45 || a.length >= 45) return true;
  return b.split(/\s+/).length >= 6 || a.split(/\s+/).length >= 6;
}

/**
 * Fasst aufeinanderfolgende Diff-Teile desselben Typs zusammen.
 */
function coalesceParts(parts: WordDiffPart[]): WordDiffPart[] {
  const out: WordDiffPart[] = [];
  for (const part of parts) {
    if (!part.value) continue;
    const prev = out[out.length - 1];
    if (prev && prev.type === part.type) {
      prev.value += part.value;
    } else {
      out.push({ type: part.type, value: part.value });
    }
  }
  return out;
}

/**
 * Berechnet einen Wort-für-Wort-Diff zwischen `before` und `after`.
 * Bei sehr langen Texten (> MAX_TOKENS pro Seite) wird sicher auf einen
 * einfachen Block-Diff zurückgefallen.
 */
export function computeWordDiff(before: string, after: string): WordDiffPart[] {
  if (before === after) {
    return before ? [{ type: 'same', value: before }] : [];
  }
  if (!before) {
    return [{ type: 'added', value: after }];
  }
  if (!after) {
    return [{ type: 'removed', value: before }];
  }

  const a = tokenize(before);
  const b = tokenize(after);

  // Gemeinsames Präfix & Suffix schnell abschneiden (reduziert LCS-Matrix stark)
  let start = 0;
  const minLen = Math.min(a.length, b.length);
  while (start < minLen && a[start] === b[start]) start += 1;

  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA -= 1;
    endB -= 1;
  }

  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);

  const prefix = start > 0 ? [{ type: 'same' as const, value: a.slice(0, start).join('') }] : [];
  const suffix = endA < a.length ? [{ type: 'same' as const, value: a.slice(endA).join('') }] : [];

  if (midA.length === 0) {
    return coalesceParts([...prefix, { type: 'added', value: midB.join('') }, ...suffix]);
  }
  if (midB.length === 0) {
    return coalesceParts([...prefix, { type: 'removed', value: midA.join('') }, ...suffix]);
  }

  if (midA.length > MAX_TOKENS || midB.length > MAX_TOKENS) {
    return coalesceParts([
      ...prefix,
      { type: 'removed', value: midA.join('') },
      { type: 'added', value: midB.join('') },
      ...suffix,
    ]);
  }

  const m = midA.length;
  const n = midB.length;
  const width = n + 1;
  const dp = new Uint16Array((m + 1) * width);

  for (let i = m - 1; i >= 0; i -= 1) {
    const row = i * width;
    const nextRow = (i + 1) * width;
    for (let j = n - 1; j >= 0; j -= 1) {
      if (midA[i] === midB[j]) {
        dp[row + j] = dp[nextRow + j + 1] + 1;
      } else {
        const down = dp[nextRow + j];
        const right = dp[row + j + 1];
        dp[row + j] = down >= right ? down : right;
      }
    }
  }

  const midParts: WordDiffPart[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (midA[i] === midB[j]) {
      midParts.push({ type: 'same', value: midA[i] });
      i += 1;
      j += 1;
    } else if (dp[(i + 1) * width + j] >= dp[i * width + (j + 1)]) {
      midParts.push({ type: 'removed', value: midA[i] });
      i += 1;
    } else {
      midParts.push({ type: 'added', value: midB[j] });
      j += 1;
    }
  }
  while (i < m) {
    midParts.push({ type: 'removed', value: midA[i] });
    i += 1;
  }
  while (j < n) {
    midParts.push({ type: 'added', value: midB[j] });
    j += 1;
  }

  return coalesceParts([...prefix, ...midParts, ...suffix]);
}
