export interface TextSegment {
  type: "text" | "inline-math" | "display-math";
  content: string;
}

const MATH_PATTERN =
  /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)([^\n$]*?\S)\$)/g;

/**
 * Splits text containing LaTeX math delimiters ($$...$$, \[...\], \(...\), $...$)
 * into plain text and math segments while preserving Bengali and English prose.
 */
export function parseMathSegments(input: string): TextSegment[] {
  if (!input) return [];

  const segments: TextSegment[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(MATH_PATTERN)) {
    const fullMatch = match[0];
    const index = match.index ?? 0;

    if (index > lastIndex) {
      segments.push({
        type: "text",
        content: input.slice(lastIndex, index),
      });
    }

    if (fullMatch.startsWith("$$") && fullMatch.endsWith("$$")) {
      segments.push({
        type: "display-math",
        content: fullMatch.slice(2, -2).trim(),
      });
    } else if (fullMatch.startsWith("\\[") && fullMatch.endsWith("\\]")) {
      segments.push({
        type: "display-math",
        content: fullMatch.slice(2, -2).trim(),
      });
    } else if (fullMatch.startsWith("\\(") && fullMatch.endsWith("\\)")) {
      segments.push({
        type: "inline-math",
        content: fullMatch.slice(2, -2).trim(),
      });
    } else if (fullMatch.startsWith("$") && fullMatch.endsWith("$")) {
      const inner = fullMatch.slice(1, -1).trim();
      // Avoid treating plain currency like "$100 and $200" as math unless it has math tokens
      const looksLikeCurrencyOnly = /^\d+(?:[.,]\d+)?(?:\s|$)/.test(inner) && !/[\\^_{}=+\-*/<>]/.test(inner);
      if (looksLikeCurrencyOnly) {
        segments.push({ type: "text", content: fullMatch });
      } else {
        segments.push({ type: "inline-math", content: inner });
      }
    }

    lastIndex = index + fullMatch.length;
  }

  if (lastIndex < input.length) {
    segments.push({
      type: "text",
      content: input.slice(lastIndex),
    });
  }

  return segments;
}
