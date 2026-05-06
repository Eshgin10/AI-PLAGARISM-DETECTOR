def calculate_risk_level(plagiarism_score: float, ai_score: float) -> str:
    combined_score = (plagiarism_score + ai_score) / 2

    if combined_score < 30:
        return "Low"
    if combined_score <= 70:
        return "Medium"
    return "High"

