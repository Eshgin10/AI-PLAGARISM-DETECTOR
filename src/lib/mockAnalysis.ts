import { analyzeTextLocally } from "./clientAnalysis";

export type AnalysisResult = {
  plagiarism: number;
  ai_score: number;
  risk: string;
  highlights: { text: string; type: "plagiarism" | "ai" | "clean" }[];
};

const SIMULATED_DELAY_MS = 500;

export async function analyzeText(text: string): Promise<AnalysisResult> {
  // Client-side statistical analysis (no backend/API required).
  await new Promise((resolve) => setTimeout(resolve, SIMULATED_DELAY_MS));
  return analyzeTextLocally(text);
}
