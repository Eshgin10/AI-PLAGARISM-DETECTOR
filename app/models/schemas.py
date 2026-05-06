from typing import Literal

from pydantic import BaseModel, Field, field_validator


class AnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=20, max_length=10000, description="Text to analyze.")

    @field_validator("text")
    @classmethod
    def text_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Text cannot be blank.")
        return value


class SimilarityMatch(BaseModel):
    source: str
    similarity: float = Field(..., ge=0, le=100)


class AnalyzeDetails(BaseModel):
    similarity_matches: list[SimilarityMatch]
    perplexity: float = Field(..., ge=0, le=100)
    burstiness: float = Field(..., ge=0, le=100)
    repetition: float = Field(..., ge=0, le=100)
    vocabulary: float = Field(..., ge=0, le=100)
    pos_consistency: float = Field(..., ge=0, le=100)


class AnalyzeResponse(BaseModel):
    plagiarism_score: float = Field(..., ge=0, le=100)
    ai_score: float = Field(..., ge=0, le=100)
    risk_level: Literal["Low", "Medium", "High"]
    details: AnalyzeDetails
    explanation: list[str]

