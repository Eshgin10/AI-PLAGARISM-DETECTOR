import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { text } = await req.json();
    if (!text || typeof text !== "string" || text.trim().length < 20) {
      return new Response(JSON.stringify({ error: "Text must be at least 20 characters." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    // Split text into sentences for highlighting
    const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];

    const prompt = `You are a plagiarism and AI content detector. Analyze the following text and return a JSON response using the tool provided.

For each sentence, classify it as one of:
- "plagiarism" if it sounds like it was copied from a common source (generic, encyclopedic, or overly formal phrasing)
- "ai" if it sounds AI-generated (overly smooth, lacks personal voice, uses filler transitions like "Furthermore", "Moreover", "It is worth noting")
- "clean" if it sounds naturally human-written

Also provide:
- plagiarism: overall plagiarism percentage (0-100)
- ai_score: overall AI-generated probability (0-100)
- risk: "Low" if both scores < 30, "High" if either > 70, otherwise "Medium"

Here is the text to analyze:

${text}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: "You are an expert text analysis tool. Always use the provided tool to return structured results." },
          { role: "user", content: prompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "return_analysis",
              description: "Return the plagiarism and AI detection analysis results",
              parameters: {
                type: "object",
                properties: {
                  plagiarism: { type: "number", description: "Overall plagiarism percentage 0-100" },
                  ai_score: { type: "number", description: "Overall AI probability percentage 0-100" },
                  risk: { type: "string", enum: ["Low", "Medium", "High"] },
                  highlights: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        text: { type: "string", description: "The sentence or text chunk" },
                        type: { type: "string", enum: ["plagiarism", "ai", "clean"] },
                      },
                      required: ["text", "type"],
                    },
                  },
                },
                required: ["plagiarism", "ai_score", "risk", "highlights"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "return_analysis" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add funds in Settings." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errText = await response.text();
      console.error("AI gateway error:", response.status, errText);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    
    if (!toolCall?.function?.arguments) {
      throw new Error("No structured response from AI");
    }

    const result = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-text error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
