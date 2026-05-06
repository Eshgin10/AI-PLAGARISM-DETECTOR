import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import ResultsPanel from "@/components/ResultsPanel";
import InteractiveSphere from "@/components/InteractiveSphere";
import { analyzeText } from "@/lib/mockAnalysis";
import {
  Upload,
  Loader2,
  FileText,
  X,
  Bell,
  Sparkles,
  Search,
  ChevronDown,
  Check,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

type AnalysisResult = {
  plagiarism: number;
  ai_score: number;
  risk: string;
  highlights: { text: string; type: "plagiarism" | "ai" | "clean" }[];
};

const Index = () => {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState("OpenAI: gpt-4o-mini");
  const [isModelMenuOpen, setIsModelMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const modelMenuRef = useRef<HTMLDivElement>(null);
  const modelOptions = ["OpenAI: gpt-4o-mini", "OpenAI: gpt-4.1-mini"];

  const resizeTextarea = () => {
    const textarea = textAreaRef.current;
    if (!textarea) return;

    const maxHeight = 260;
    textarea.style.height = "auto";
    const nextHeight = Math.min(textarea.scrollHeight, maxHeight);
    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxHeight ? "auto" : "hidden";
  };

  useEffect(() => {
    resizeTextarea();
  }, [text]);

  useEffect(() => {
    if (result && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [result]);

  useEffect(() => {
    const onClickOutside = (event: MouseEvent) => {
      if (!modelMenuRef.current) return;
      if (!modelMenuRef.current.contains(event.target as Node)) {
        setIsModelMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const handleAnalyze = async () => {
    if (!text.trim()) return;
    if (text.trim().length < 20) {
      toast({
        title: "Analysis failed",
        description: "Please enter at least 20 characters to analyze.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    setResult(null);
    try {
      const res = await analyzeText(text);
      setResult(res);
    } catch (err: any) {
      const description =
        err instanceof Error && err.message
          ? err.message
          : "Something went wrong. Please try again.";

      toast({
        title: "Analysis failed",
        description,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
    ];
    if (!allowed.includes(file.type)) {
      toast({
        title: "Unsupported file",
        description: "Please upload a PDF, DOCX, or TXT file.",
        variant: "destructive",
      });
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Maximum file size is 20MB.",
        variant: "destructive",
      });
      return;
    }

    setFileName(file.name);

    if (file.type === "text/plain") {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setText((ev.target?.result as string) || "");
      };
      reader.readAsText(file);
    } else {
      // For PDF/DOCX, inject mock text (real parsing later)
      setText(
        `[Content extracted from "${file.name}"]\n\nThe increasing reliance on artificial intelligence in academic writing has raised significant concerns among educators and institutions worldwide. Recent studies suggest that a growing percentage of submitted papers contain AI-generated passages, prompting universities to adopt more sophisticated detection tools. While AI can serve as a valuable writing aid, the distinction between assistance and authorship remains a critical ethical question.`
      );
      toast({
        title: "File loaded",
        description: `"${file.name}" has been processed. PDF/DOCX parsing uses mock data for now.`,
      });
    }

    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const clearFile = () => {
    setFileName(null);
    setText("");
    setResult(null);
  };

  return (
    <div className="min-h-screen bg-[#111217] text-[#f3f4fb]">
      <main className="mx-auto w-full max-w-[900px] px-6 py-6">
        <header className="flex items-center justify-between">
          <h1 className="text-[32px] font-semibold tracking-tight">Analyze</h1>
          <div className="flex items-center gap-2">
            <Button className="h-9 rounded-lg bg-[#6a63ff] px-4 text-xs text-white hover:bg-[#5b54f5]">
              Free Plan
            </Button>
            <Button size="icon" variant="ghost" className="h-9 w-9 rounded-lg border border-white/10 bg-white/[0.02]">
              <Bell className="h-4 w-4 text-[#b8b8c8]" />
            </Button>
          </div>
        </header>

        <div className="py-12 text-center">
          <InteractiveSphere />
          <h2 className="mt-10 text-5xl font-semibold tracking-tight text-[#f7f7ff]">Analyze with OpenAI.</h2>
          <p className="mt-3 text-5xl font-semibold tracking-tight text-[#e9e9f7]">Plagiarism + AI Detection</p>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-[#1a1b24]/80 p-4">
            <p className="flex items-center gap-2 text-base font-medium">
                <Sparkles className="h-4 w-4" /> AI Probability
            </p>
              <p className="mt-2 text-sm text-[#a7a8bc]">Uses OpenAI + statistical signals for AI-likelihood scoring.</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#1a1b24]/80 p-4">
            <p className="flex items-center gap-2 text-base font-medium">
                <Search className="h-4 w-4" /> Similarity Matching
            </p>
              <p className="mt-2 text-sm text-[#a7a8bc]">Compares content against indexed references for plagiarism risk.</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#1a1b24]/80 p-4">
            <p className="flex items-center gap-2 text-base font-medium">
                <Sparkles className="h-4 w-4" /> Risk Classification
            </p>
              <p className="mt-2 text-sm text-[#a7a8bc]">Combines analysis signals into low, medium, or high risk.</p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-[#1a1b24]/80 p-4">
          <Textarea
            ref={textAreaRef}
            placeholder="Ask Anything..."
            className="custom-scrollbar min-h-[96px] resize-none border-0 bg-transparent p-0 text-base text-[#f2f2fb] placeholder:text-[#9fa2bb] focus:outline-none focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />

          <div className="mt-3 flex items-center justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt"
                className="hidden"
                onChange={handleFileUpload}
              />
              <Button
                variant="ghost"
                className="h-9 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-[#c9c9d1] hover:text-white"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="mr-1.5 h-4 w-4" />
                Upload
              </Button>
              {fileName ? (
                <button onClick={clearFile} className="flex items-center gap-1.5 text-xs text-[#a4a7bf] hover:text-white">
                  <FileText className="h-3.5 w-3.5" />
                  {fileName}
                  <X className="h-3 w-3" />
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <div ref={modelMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setIsModelMenuOpen((prev) => !prev)}
                  className="flex h-10 min-w-[230px] items-center justify-between rounded-xl border border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,0.09),rgba(255,255,255,0.03))] px-3 text-xs font-medium text-[#ececff] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] outline-none transition hover:border-[#8f89ff]/80 hover:bg-[linear-gradient(180deg,rgba(255,255,255,0.12),rgba(255,255,255,0.04))] focus-visible:border-[#918aff] focus-visible:shadow-[0_0_0_3px_rgba(106,99,255,0.24)]"
                >
                  <span>{selectedModel}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#c8c8da] transition-transform ${
                      isModelMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isModelMenuOpen && (
                  <div className="absolute right-0 z-20 mt-2 w-full overflow-hidden rounded-xl border border-white/15 bg-[#1a1b24] p-1 shadow-[0_20px_40px_rgba(0,0,0,0.45)] backdrop-blur-md">
                    {modelOptions.map((model) => {
                      const active = model === selectedModel;
                      return (
                        <button
                          key={model}
                          type="button"
                          onClick={() => {
                            setSelectedModel(model);
                            setIsModelMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${
                            active
                              ? "bg-[#6a63ff]/20 text-[#f3f3ff]"
                              : "text-[#c5c6d4] hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          <span>{model}</span>
                          {active ? <Check className="h-3.5 w-3.5 text-[#a7a2ff]" /> : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <Button
                onClick={handleAnalyze}
                disabled={!text.trim() || loading}
                className="h-10 rounded-lg bg-[#6a63ff] px-4 text-white hover:bg-[#5b54f5]"
              >
                {loading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Search className="mr-1.5 h-4 w-4" />}
                Analyze
              </Button>
            </div>
          </div>
        </div>

        {result && (
          <section ref={resultsRef} className="mt-6">
            <ResultsPanel result={result} />
          </section>
        )}
      </main>
    </div>
  );
};

export default Index;
