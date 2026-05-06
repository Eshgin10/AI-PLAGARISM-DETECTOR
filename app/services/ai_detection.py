import json
import logging
import math
import os
import re
from collections import Counter
from dataclasses import dataclass
from statistics import mean, pstdev

logger = logging.getLogger(__name__)


@dataclass
class AIDetectionResult:
    ai_score: float
    perplexity: float
    burstiness: float
    repetition: float
    vocabulary: float
    pos_consistency: float
    explanation: list[str]


class AIDetectionService:
    LLM_BLEND_WEIGHT = 0.65

    # Weights are centralized for easy tuning.
    WEIGHTS: dict[str, float] = {
        "perplexity": 0.25,
        "burstiness": 0.20,
        "repetition": 0.20,
        "vocabulary": 0.20,
        "pos_consistency": 0.15,
    }

    # Approximate common English word frequencies.
    WORD_PROB: dict[str, float] = {
        "the": 0.07,
        "of": 0.04,
        "and": 0.03,
        "to": 0.03,
        "a": 0.025,
        "in": 0.02,
        "is": 0.018,
        "that": 0.014,
        "for": 0.012,
        "it": 0.011,
        "on": 0.011,
        "with": 0.01,
        "as": 0.009,
        "this": 0.008,
        "are": 0.008,
        "be": 0.008,
        "by": 0.007,
        "or": 0.007,
        "an": 0.006,
        "from": 0.006,
        "at": 0.006,
        "not": 0.005,
        "have": 0.005,
        "can": 0.004,
        "will": 0.004,
        "we": 0.004,
        "you": 0.004,
        "text": 0.0025,
        "analysis": 0.0022,
        "model": 0.002,
        "data": 0.002,
    }

    def __init__(self) -> None:
        self._spacy_nlp = self._load_spacy_model()
        self._openai_client = self._build_openai_client()
        self._openai_model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

    def _build_openai_client(self):
        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            return None

        try:
            from openai import OpenAI

            return OpenAI(api_key=api_key)
        except Exception as exc:
            logger.warning("OpenAI client initialization failed. Falling back to local detection. reason=%s", exc)
            return None

    def _load_spacy_model(self):
        try:
            import spacy

            return spacy.load("en_core_web_sm")
        except Exception:
            return None

    def analyze(self, text: str) -> AIDetectionResult:
        sentences = self._split_sentences(text)
        words = self._tokenize_words(text)

        if not sentences or not words:
            return AIDetectionResult(
                ai_score=0.0,
                perplexity=0.0,
                burstiness=0.0,
                repetition=0.0,
                vocabulary=0.0,
                pos_consistency=0.0,
                explanation=["Input is too short for reliable AI detection."],
            )

        sentence_words = [self._tokenize_words(sentence) for sentence in sentences]
        sentence_perplexities = [self._sentence_perplexity(tokens) for tokens in sentence_words if tokens]

        perplexity_raw = mean(sentence_perplexities) if sentence_perplexities else 1000.0
        perplexity_score = self._normalize_perplexity(perplexity_raw)

        burstiness_score = self._compute_burstiness_score(sentences)
        repetition_score = self._compute_repetition_score(words)
        vocabulary_score = self._compute_vocabulary_score(words)
        pos_consistency_score = self._compute_pos_consistency_score(sentences)

        weighted = (
            self.WEIGHTS["perplexity"] * perplexity_score
            + self.WEIGHTS["burstiness"] * burstiness_score
            + self.WEIGHTS["repetition"] * repetition_score
            + self.WEIGHTS["vocabulary"] * vocabulary_score
            + self.WEIGHTS["pos_consistency"] * pos_consistency_score
        )
        local_ai_score = round(max(0.0, min(weighted, 100.0)), 2)

        explanation = self._build_explanation(
            perplexity_score=perplexity_score,
            burstiness_score=burstiness_score,
            repetition_score=repetition_score,
            vocabulary_score=vocabulary_score,
            pos_consistency_score=pos_consistency_score,
        )

        ai_score = local_ai_score
        llm_result = self._analyze_with_openai(text) if len(text.strip()) >= 50 else None
        if llm_result:
            ai_score = round(
                (llm_result["ai_score"] * self.LLM_BLEND_WEIGHT)
                + (local_ai_score * (1 - self.LLM_BLEND_WEIGHT)),
                2,
            )
            explanation = [
                f"OpenAI verdict: {llm_result['verdict']} ({round(llm_result['ai_score'], 2)}% AI-likelihood).",
                llm_result["reasoning"],
                *explanation,
            ][:5]

        return AIDetectionResult(
            ai_score=ai_score,
            perplexity=round(perplexity_score, 2),
            burstiness=round(burstiness_score, 2),
            repetition=round(repetition_score, 2),
            vocabulary=round(vocabulary_score, 2),
            pos_consistency=round(pos_consistency_score, 2),
            explanation=explanation,
        )

    def _analyze_with_openai(self, text: str) -> dict[str, float | str] | None:
        if not self._openai_client:
            return None

        prompt = f"""Analyze the following text and determine if it was written by a human or generated by AI.

Return ONLY a JSON object with this exact structure:
{{
  "verdict": "AI" | "Human" | "Mixed",
  "confidence": 0-100,
  "reasoning": "2-3 sentence explanation"
}}

Text to analyze:
\"\"\"
{text}
\"\"\"
"""

        try:
            response = self._openai_client.chat.completions.create(
                model=self._openai_model,
                temperature=0,
                response_format={"type": "json_object"},
                messages=[{"role": "user", "content": prompt}],
            )
            raw = response.choices[0].message.content or "{}"
            parsed = json.loads(raw)

            verdict = str(parsed.get("verdict", "Mixed")).strip().title()
            confidence = float(parsed.get("confidence", 50))
            confidence = max(0.0, min(confidence, 100.0))
            reasoning = str(parsed.get("reasoning", "No reasoning provided by model.")).strip()

            if verdict == "Ai":
                verdict = "AI"

            if verdict == "AI":
                ai_score = confidence
            elif verdict == "Human":
                ai_score = 100 - confidence
            else:
                ai_score = 50.0

            return {"ai_score": ai_score, "verdict": verdict, "reasoning": reasoning}
        except Exception as exc:
            logger.warning("OpenAI analysis failed. Using local signals only. reason=%s", exc)
            return None

    def _split_sentences(self, text: str) -> list[str]:
        return [s.strip() for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s.strip()]

    def _tokenize_words(self, text: str) -> list[str]:
        return re.findall(r"\b[a-zA-Z']+\b", text.lower())

    def _sentence_perplexity(self, tokens: list[str]) -> float:
        if not tokens:
            return 1000.0
        epsilon = 1e-6
        log_prob_sum = 0.0
        for token in tokens:
            prob = self.WORD_PROB.get(token, epsilon)
            log_prob_sum += -math.log(prob)
        return math.exp(log_prob_sum / len(tokens))

    def _normalize_perplexity(self, perplexity_raw: float) -> float:
        # Lower perplexity indicates more predictable language; map to higher AI-likelihood.
        min_ppl = 5.0
        max_ppl = 250.0
        clamped = max(min_ppl, min(perplexity_raw, max_ppl))
        human_likeness = (clamped - min_ppl) / (max_ppl - min_ppl)
        return (1 - human_likeness) * 100

    def _compute_burstiness_score(self, sentences: list[str]) -> float:
        sentence_lengths = [len(self._tokenize_words(sentence)) for sentence in sentences]
        if len(sentence_lengths) < 2:
            return 50.0

        std_dev = pstdev(sentence_lengths)
        # Humans usually show higher sentence-length variance than generated text.
        std_cap = 12.0
        normalized = min(std_dev / std_cap, 1.0)
        return (1 - normalized) * 100

    def _compute_repetition_score(self, words: list[str]) -> float:
        if len(words) < 6:
            return 20.0

        bigrams = list(zip(words, words[1:]))
        trigrams = list(zip(words, words[1:], words[2:])) if len(words) >= 3 else []

        bigram_counter = Counter(bigrams)
        trigram_counter = Counter(trigrams)

        repeated_bigram_count = sum(count - 1 for count in bigram_counter.values() if count > 1)
        repeated_trigram_count = sum(count - 1 for count in trigram_counter.values() if count > 1)
        total_ngrams = max(len(bigrams) + len(trigrams), 1)

        repetition_ratio = (repeated_bigram_count + repeated_trigram_count) / total_ngrams
        return min(repetition_ratio * 400, 100)

    def _compute_vocabulary_score(self, words: list[str]) -> float:
        unique_ratio = len(set(words)) / max(len(words), 1)
        # Lower lexical diversity is often more AI-like.
        return max(0.0, min((1 - unique_ratio) * 150, 100))

    def _compute_pos_consistency_score(self, sentences: list[str]) -> float:
        if len(sentences) < 2:
            return 50.0

        if self._spacy_nlp:
            return self._spacy_pos_consistency_score(sentences)
        return self._fallback_structure_consistency_score(sentences)

    def _spacy_pos_consistency_score(self, sentences: list[str]) -> float:
        pattern_texts: list[str] = []
        for sentence in sentences:
            doc = self._spacy_nlp(sentence)
            pattern = " ".join(token.pos_ for token in doc if not token.is_space)
            if pattern:
                pattern_texts.append(pattern)

        if len(pattern_texts) < 2:
            return 50.0

        counts = Counter(pattern_texts)
        concentration = max(counts.values()) / len(pattern_texts)
        return min(concentration * 120, 100)

    def _fallback_structure_consistency_score(self, sentences: list[str]) -> float:
        # POS fallback: sentence "shape" as a coarse grammatical pattern.
        shapes = [self._sentence_shape(sentence) for sentence in sentences]
        counts = Counter(shapes)
        concentration = max(counts.values()) / max(len(shapes), 1)
        return min(concentration * 120, 100)

    def _sentence_shape(self, sentence: str) -> str:
        words = self._tokenize_words(sentence)
        shape_tags: list[str] = []
        for word in words:
            if word in {"the", "a", "an"}:
                shape_tags.append("DET")
            elif word in {"is", "are", "was", "were", "be", "am"}:
                shape_tags.append("AUX")
            elif word.endswith("ly"):
                shape_tags.append("ADV")
            elif word.endswith(("ing", "ed")):
                shape_tags.append("VERB")
            elif word.endswith(("tion", "ment", "ness", "ity")):
                shape_tags.append("NOUN")
            else:
                shape_tags.append("X")
        return " ".join(shape_tags[:12])

    def _build_explanation(
        self,
        perplexity_score: float,
        burstiness_score: float,
        repetition_score: float,
        vocabulary_score: float,
        pos_consistency_score: float,
    ) -> list[str]:
        notes: list[str] = []
        if perplexity_score >= 65:
            notes.append("Language is highly predictable, indicating low perplexity.")
        if burstiness_score >= 60:
            notes.append("Low sentence variation detected.")
        if repetition_score >= 45:
            notes.append("Repetitive phrasing and n-gram reuse found.")
        if vocabulary_score >= 55:
            notes.append("Low vocabulary diversity detected.")
        if pos_consistency_score >= 60:
            notes.append("Sentence structure remains unusually consistent.")

        if not notes:
            notes.append("Patterns look mixed and closer to human variation.")
        return notes

