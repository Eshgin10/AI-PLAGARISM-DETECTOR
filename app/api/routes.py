import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, Request

from app.dependencies import get_analysis_service
from app.models.schemas import AnalyzeRequest, AnalyzeResponse
from app.services.analysis_service import AnalysisService

router = APIRouter()
RATE_LIMIT_WINDOW_SECONDS = 60
RATE_LIMIT_MAX_REQUESTS = 10
_request_log: dict[str, deque[float]] = defaultdict(deque)


def _enforce_rate_limit(ip: str) -> None:
    now = time.time()
    history = _request_log[ip]

    while history and (now - history[0]) > RATE_LIMIT_WINDOW_SECONDS:
        history.popleft()

    if len(history) >= RATE_LIMIT_MAX_REQUESTS:
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Please retry in a minute.")

    history.append(now)


@router.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze_text(
    request: Request,
    payload: AnalyzeRequest,
    analysis_service: AnalysisService = Depends(get_analysis_service),
) -> AnalyzeResponse:
    client_ip = request.client.host if request.client else "unknown"
    _enforce_rate_limit(client_ip)
    return analysis_service.analyze_text(payload.text)

