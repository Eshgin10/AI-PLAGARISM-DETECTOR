import logging

from app.models.schemas import AnalyzeDetails, AnalyzeResponse, SimilarityMatch
from app.services.ai_detection import AIDetectionService
from app.services.plagiarism_service import PlagiarismService
from app.utils.risk import calculate_risk_level

logger = logging.getLogger(__name__)


class AnalysisService:
    def __init__(
        self,
        plagiarism_service: PlagiarismService,
        ai_detection_service: AIDetectionService,
    ) -> None:
        self._plagiarism_service = plagiarism_service
        self._ai_detection_service = ai_detection_service

    def analyze_text(self, text: str) -> AnalyzeResponse:
        plagiarism_score, similarity_matches = self._plagiarism_service.analyze(text=text)
        ai_result = self._ai_detection_service.analyze(text=text)
        ai_score = ai_result.ai_score
        risk_level = calculate_risk_level(plagiarism_score=plagiarism_score, ai_score=ai_score)

        logger.info(
            "Analysis complete | plagiarism_score=%.2f ai_score=%.2f risk=%s",
            plagiarism_score,
            ai_score,
            risk_level,
        )

        return AnalyzeResponse(
            plagiarism_score=plagiarism_score,
            ai_score=ai_score,
            risk_level=risk_level,
            details=AnalyzeDetails(
                similarity_matches=[
                    SimilarityMatch(source=match["source"], similarity=match["similarity"])
                    for match in similarity_matches
                ],
                perplexity=ai_result.perplexity,
                burstiness=ai_result.burstiness,
                repetition=ai_result.repetition,
                vocabulary=ai_result.vocabulary,
                pos_consistency=ai_result.pos_consistency,
            ),
            explanation=ai_result.explanation,
        )

