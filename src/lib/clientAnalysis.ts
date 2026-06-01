import { DUMMY_CORPUS } from "./corpus";

const ENGLISH_STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for", "of", "as", "by",
  "is", "are", "was", "were", "be", "been", "being", "have", "has", "had", "do", "does",
  "did", "will", "would", "could", "should", "may", "might", "must", "shall", "can",
  "this", "that", "these", "those", "it", "its", "they", "them", "their", "we", "our",
  "you", "your", "he", "she", "his", "her", "with", "from", "not", "no",
]);

const WORD_PROB: Record<string, number> = {
  the: 0.07, of: 0.04, and: 0.03, to: 0.03, a: 0.025, in: 0.02, is: 0.018,
  that: 0.014, for: 0.012, it: 0.011, on: 0.011, with: 0.01, as: 0.009,
  this: 0.008, are: 0.008, be: 0.008, by: 0.007, or: 0.007, an: 0.006,
  from: 0.006, at: 0.006, not: 0.005, have: 0.005, can: 0.004, will: 0.004,
  we: 0.004, you: 0.004, text: 0.0025, analysis: 0.0022, model: 0.002, data: 0.002,
};

const AI_WEIGHTS = {
  perplexity: 0.25,
  burstiness: 0.2,
  repetition: 0.2,
  vocabulary: 0.2,
  pos_consistency: 0.15,
};

function tokenizeWords(text: string): string[] {
  return text.toLowerCase().match(/\b[a-z']+\b/g) ?? [];
}

function splitSentences(text: string): string[] {
  return text
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function tokenizeForTfidf(text: string): string[] {
  return tokenizeWords(text).filter((w) => !ENGLISH_STOP_WORDS.has(w));
}

function buildTfidfVectors(documents: string[]): number[][] {
  const tokenized = documents.map(tokenizeForTfidf);
  const df = new Map<string, number>();

  for (const tokens of tokenized) {
    const unique = new Set(tokens);
    for (const term of unique) {
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  }

  const vocab = [...df.keys()];
  const n = documents.length;

  return tokenized.map((tokens) => {
    const tf = new Map<string, number>();
    for (const term of tokens) {
      tf.set(term, (tf.get(term) ?? 0) + 1);
    }
    const len = Math.max(tokens.length, 1);

    return vocab.map((term) => {
      const termFreq = (tf.get(term) ?? 0) / len;
      const idf = Math.log((n + 1) / ((df.get(term) ?? 0) + 1)) + 1;
      return termFreq * idf;
    });
  });
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function analyzePlagiarism(text: string): number {
  const corpusTexts = DUMMY_CORPUS.map((e) => e.text);
  const allDocs = [...corpusTexts, text];
  const vectors = buildTfidfVectors(allDocs);
  const inputVector = vectors[vectors.length - 1];
  const corpusVectors = vectors.slice(0, -1);

  let maxSim = 0;
  for (const corpusVector of corpusVectors) {
    maxSim = Math.max(maxSim, cosineSimilarity(inputVector, corpusVector));
  }
  return Math.round(maxSim * 10000) / 100;
}

function sentencePerplexity(tokens: string[]): number {
  if (tokens.length === 0) return 1000;
  const epsilon = 1e-6;
  let logProbSum = 0;
  for (const token of tokens) {
    const prob = WORD_PROB[token] ?? epsilon;
    logProbSum += -Math.log(prob);
  }
  return Math.exp(logProbSum / tokens.length);
}

function normalizePerplexity(raw: number): number {
  const minPpl = 5;
  const maxPpl = 250;
  const clamped = Math.max(minPpl, Math.min(raw, maxPpl));
  const humanLikeness = (clamped - minPpl) / (maxPpl - minPpl);
  return (1 - humanLikeness) * 100;
}

function populationStdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function burstinessScore(sentences: string[]): number {
  const lengths = sentences.map((s) => tokenizeWords(s).length);
  if (lengths.length < 2) return 50;
  const stdDev = populationStdDev(lengths);
  const normalized = Math.min(stdDev / 12, 1);
  return (1 - normalized) * 100;
}

function repetitionScore(words: string[]): number {
  if (words.length < 6) return 20;
  const bigrams: string[] = [];
  const trigrams: string[] = [];
  for (let i = 0; i < words.length - 1; i++) {
    bigrams.push(`${words[i]}_${words[i + 1]}`);
  }
  for (let i = 0; i < words.length - 2; i++) {
    trigrams.push(`${words[i]}_${words[i + 1]}_${words[i + 2]}`);
  }

  const countRepeats = (items: string[]) => {
    const counts = new Map<string, number>();
    for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
    let repeated = 0;
    for (const c of counts.values()) {
      if (c > 1) repeated += c - 1;
    }
    return repeated;
  };

  const totalNgrams = Math.max(bigrams.length + trigrams.length, 1);
  const ratio =
    (countRepeats(bigrams) + countRepeats(trigrams)) / totalNgrams;
  return Math.min(ratio * 400, 100);
}

function vocabularyScore(words: string[]): number {
  const uniqueRatio = new Set(words).size / Math.max(words.length, 1);
  return Math.max(0, Math.min((1 - uniqueRatio) * 150, 100));
}

function sentenceShape(sentence: string): string {
  const words = tokenizeWords(sentence);
  const tags: string[] = [];
  for (const word of words) {
    if (["the", "a", "an"].includes(word)) tags.push("DET");
    else if (["is", "are", "was", "were", "be", "am"].includes(word)) tags.push("AUX");
    else if (word.endsWith("ly")) tags.push("ADV");
    else if (word.endsWith("ing") || word.endsWith("ed")) tags.push("VERB");
    else if (/(tion|ment|ness|ity)$/.test(word)) tags.push("NOUN");
    else tags.push("X");
  }
  return tags.slice(0, 12).join(" ");
}

function structureConsistencyScore(sentences: string[]): number {
  if (sentences.length < 2) return 50;
  const shapes = sentences.map(sentenceShape);
  const counts = new Map<string, number>();
  for (const shape of shapes) counts.set(shape, (counts.get(shape) ?? 0) + 1);
  const maxCount = Math.max(...counts.values());
  return Math.min((maxCount / shapes.length) * 120, 100);
}

function analyzeAiScore(text: string): number {
  const sentences = splitSentences(text);
  const words = tokenizeWords(text);
  if (!sentences.length || !words.length) return 0;

  const sentencePerplexities = sentences
    .map((s) => sentencePerplexity(tokenizeWords(s)))
    .filter((p) => Number.isFinite(p));

  const perplexityRaw =
    sentencePerplexities.length > 0
      ? sentencePerplexities.reduce((a, b) => a + b, 0) / sentencePerplexities.length
      : 1000;

  const perplexity = normalizePerplexity(perplexityRaw);
  const burstiness = burstinessScore(sentences);
  const repetition = repetitionScore(words);
  const vocabulary = vocabularyScore(words);
  const structure = structureConsistencyScore(sentences);

  const weighted =
    AI_WEIGHTS.perplexity * perplexity +
    AI_WEIGHTS.burstiness * burstiness +
    AI_WEIGHTS.repetition * repetition +
    AI_WEIGHTS.vocabulary * vocabulary +
    AI_WEIGHTS.pos_consistency * structure;

  return Math.round(Math.max(0, Math.min(weighted, 100)) * 100) / 100;
}

function calculateRisk(plagiarism: number, ai: number): string {
  const combined = (plagiarism + ai) / 2;
  if (combined < 30) return "Low";
  if (combined <= 70) return "Medium";
  return "High";
}

export type ClientAnalysisResult = {
  plagiarism: number;
  ai_score: number;
  risk: string;
  highlights: { text: string; type: "plagiarism" | "ai" | "clean" }[];
};

export function analyzeTextLocally(text: string): ClientAnalysisResult {
  const plagiarism = analyzePlagiarism(text);
  const ai_score = analyzeAiScore(text);
  const risk = calculateRisk(plagiarism, ai_score);

  return {
    plagiarism,
    ai_score,
    risk,
    highlights: [
      {
        text,
        type: plagiarism >= ai_score ? "plagiarism" : "ai",
      },
    ],
  };
}
