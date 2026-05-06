from functools import lru_cache

from app.services.ai_detection import AIDetectionService
from app.services.analysis_service import AnalysisService
from app.services.plagiarism_service import PlagiarismService


@lru_cache(maxsize=1)
def get_analysis_service() -> AnalysisService:
    plagiarism_service = PlagiarismService()
    ai_detection_service = AIDetectionService()
    return AnalysisService(
        plagiarism_service=plagiarism_service,
        ai_detection_service=ai_detection_service,
    )

