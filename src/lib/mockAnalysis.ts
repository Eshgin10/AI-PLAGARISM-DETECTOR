export type AnalysisResult = {
  plagiarism: number;
  ai_score: number;
  risk: string;
  highlights: { text: string; type: "plagiarism" | "ai" | "clean" }[];
};

function parseErrorMessage(errorBody: unknown): string {
  if (!errorBody || typeof errorBody !== "object") return "Analysis failed";

  const body = errorBody as { detail?: unknown; message?: unknown };

  if (typeof body.message === "string" && body.message.trim()) {
    return body.message;
  }

  if (typeof body.detail === "string" && body.detail.trim()) {
    return body.detail;
  }

  if (Array.isArray(body.detail) && body.detail.length > 0) {
    const first = body.detail[0] as { msg?: unknown };
    if (typeof first?.msg === "string" && first.msg.trim()) {
      return first.msg;
    }
  }

  return "Analysis failed";
}

export async function analyzeText(text: string): Promise<AnalysisResult> {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  let response: Response;

  try {
    response = await fetch(`${apiBaseUrl}/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("Request timed out. Please try again.");
    }
    throw new Error(`Backend unavailable at ${apiBaseUrl}. Start API server and retry.`);
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    let message = "Analysis failed";
    try {
      const errorBody = await response.json();
      message = parseErrorMessage(errorBody);
    } catch {
      // Keep default message when response isn't JSON.
    }
    throw new Error(message);
  }

  const data = await response.json();

  return {
    plagiarism: Number(data.plagiarism_score ?? 0),
    ai_score: Number(data.ai_score ?? 0),
    risk: data.risk_level ?? "Low",
    highlights: [
      {
        text,
        type:
          (Number(data.plagiarism_score ?? 0) >= Number(data.ai_score ?? 0)
            ? "plagiarism"
            : "ai") as "plagiarism" | "ai",
      },
    ],
  };
}
