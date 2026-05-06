from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.utils.dataset import DUMMY_CORPUS


class PlagiarismService:
    def __init__(self, corpus: list[dict[str, str]] | None = None) -> None:
        self._corpus = corpus or DUMMY_CORPUS
        self._vectorizer = TfidfVectorizer(stop_words="english")

    def analyze(self, text: str, top_k: int = 3) -> tuple[float, list[dict[str, float | str]]]:
        documents = [entry["text"] for entry in self._corpus]
        all_texts = documents + [text]

        tfidf_matrix = self._vectorizer.fit_transform(all_texts)
        input_vector = tfidf_matrix[-1]
        corpus_vectors = tfidf_matrix[:-1]

        similarities = cosine_similarity(input_vector, corpus_vectors).flatten()

        ranked_indices = similarities.argsort()[::-1][:top_k]
        matches: list[dict[str, float | str]] = []

        for idx in ranked_indices:
            matches.append(
                {
                    "source": self._corpus[idx]["source"],
                    "similarity": round(float(similarities[idx] * 100), 2),
                }
            )

        plagiarism_score = round(float(max(similarities, default=0.0) * 100), 2)
        return plagiarism_score, matches

