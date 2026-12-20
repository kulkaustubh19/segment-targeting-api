// Deterministic text heuristics for this simulated prototype, not a trained model.
export function textQuality(text: string): number {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.length < 10) return 0.18;
  if (words.length < 18) return 0.32;
  const unique = new Set(words).size / words.length;
  const trigrams = words.slice(2).map((_, i) => words.slice(i, i + 3).join(" "));
  const repetition = 1 - new Set(trigrams).size / trigrams.length;
  if (unique < 0.38 || repetition > 0.4) return 0.15;
  if (unique < 0.52 || repetition > 0.2) return 0.35;
  return 0.96;
}
