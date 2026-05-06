interface AnalysisResult {
  plagiarism: number;
  ai_score: number;
  risk: string;
  highlights: { text: string; type: "plagiarism" | "ai" | "clean" }[];
}

const ScoreBar = ({ value, label }: { value: number; label: string }) => (
  <div>
    <div className="flex items-baseline justify-between mb-1.5">
      <span className="text-sm font-medium text-white">{label}</span>
      <span className="text-2xl font-semibold text-white tabular-nums">{value}%</span>
    </div>
    <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
      <div
        className="h-full rounded-full bg-gradient-to-r from-[#635bff] to-[#8d86ff] transition-all duration-500"
        style={{ width: `${value}%` }}
      />
    </div>
  </div>
);

const riskBadge = (risk: string) => {
  const base = "inline-flex items-center px-3 py-1 rounded-full text-xs font-medium";
  if (risk === "Low") return `${base} bg-emerald-500/20 text-emerald-300 border border-emerald-400/30`;
  if (risk === "Medium") return `${base} bg-amber-500/20 text-amber-300 border border-amber-400/30`;
  return `${base} bg-red-500/20 text-red-300 border border-red-400/30`;
};

const ResultsPanel = ({ result }: { result: AnalysisResult }) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white uppercase tracking-[0.08em]">Results</h2>
        <span className={riskBadge(result.risk)}>{result.risk} Risk</span>
      </div>

      <div className="premium-surface rounded-xl p-5 space-y-5">
        <ScoreBar value={result.plagiarism} label="Plagiarism" />
        <ScoreBar value={result.ai_score} label="AI Probability" />
      </div>

      <div className="premium-surface rounded-xl p-5">
        <p className="text-sm font-medium text-white mb-3">Highlighted Text</p>
        <div className="text-sm leading-7 text-white/90">
          {result.highlights.map((h, i) => (
            <span
              key={i}
              className={
                h.type === "plagiarism"
                  ? "bg-red-500/20 border-b-2 border-red-400"
                  : h.type === "ai"
                  ? "bg-amber-500/20 border-b-2 border-amber-400"
                  : ""
              }
            >
              {h.text}
            </span>
          ))}
        </div>
        <div className="flex gap-5 mt-5 pt-4 border-t border-white/10 text-xs text-[#a1a1a6]">
          <span className="flex items-center gap-2">
            <span className="w-3 h-0.5 rounded bg-red-400" /> Plagiarized
          </span>
          <span className="flex items-center gap-2">
            <span className="w-3 h-0.5 rounded bg-amber-400" /> AI-generated
          </span>
        </div>
      </div>
    </div>
  );
};

export default ResultsPanel;
