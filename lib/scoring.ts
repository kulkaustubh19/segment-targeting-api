export const emphasisWeights = {
  Balanced: { topic: 40, tone: 30, moment: 30 },
  "Topic-led": { topic: 60, tone: 25, moment: 15 },
  "Moment-led": { topic: 30, tone: 20, moment: 50 },
} as const;
export type Emphasis = keyof typeof emphasisWeights;
export function scoreFit(emphasis: Emphasis, topicFraction: number, toneFraction: number, momentFraction: number, confidence: number, intentBoost = 0) {
  const weights = emphasisWeights[emphasis];
  const topicMatch = weights.topic * topicFraction;
  const toneFit = weights.tone * toneFraction;
  const momentIgnored = topicFraction < 0.5;
  const momentBoost = momentIgnored ? 0 : weights.moment * momentFraction;
  return { intentBoost, topicMatch, toneFit, momentBoost, confidence, score: Math.min(100, Math.round((topicMatch + toneFit + momentBoost + intentBoost) * confidence)), topicMatchPercent: Math.round(topicFraction * 100), emphasis, weights, note: momentIgnored ? "moment ignored: topic doesn't fit" : "Topic threshold met" };
}
