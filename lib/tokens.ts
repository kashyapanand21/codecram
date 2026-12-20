import { encode } from 'gpt-tokenizer/encoding/o200k_base';

// Source code may legitimately contain strings like "<|endoftext|>"; count
// them as ordinary text instead of throwing.
const OPTIONS = { disallowedSpecial: new Set<string>() };
const CHUNK = 50_000;

/** Token estimate using o200k_base (GPT-4o and later). Other models differ slightly. */
export function countTokens(text: string): number {
  let total = 0;
  // Chunking keeps one enormous minified line from going quadratic.
  for (let i = 0; i < text.length; i += CHUNK) {
    const part = text.slice(i, i + CHUNK);
    try {
      total += encode(part, OPTIONS).length;
    } catch {
      total += Math.ceil(part.length / 4);
    }
  }
  return total;
}
