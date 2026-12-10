import math
import uuid
from typing import Any, Dict, List

try:
    from langchain_text_splitters import RecursiveCharacterTextSplitter
except ImportError:
    try:
        from langchain.text_splitter import RecursiveCharacterTextSplitter
    except ImportError:
        class RecursiveCharacterTextSplitter:  # type: ignore[no-redef]
            def __init__(self, chunk_size: int = 600, chunk_overlap: int = 90):
                self.chunk_size = chunk_size
                self.chunk_overlap = chunk_overlap

            def split_text(self, text: str) -> List[str]:
                chunks: List[str] = []
                start = 0
                step = max(1, self.chunk_size - self.chunk_overlap)
                while start < len(text):
                    chunks.append(text[start : start + self.chunk_size])
                    start += step
                return chunks

from app.config import settings
from app.services.llm_client import invoke_llm_text

_embedder = None
_local_store: List[Dict[str, Any]] = []


def _get_embedder():
    global _embedder
    if _embedder is None:
        try:
            from sentence_transformers import SentenceTransformer
            _embedder = SentenceTransformer(settings.embedding_model)
        except Exception:
            _embedder = False
    return _embedder if _embedder is not False else None


def _embed_texts(texts: List[str]) -> List[List[float]]:
    model = _get_embedder()
    if model is not None:
        vecs = model.encode(texts, normalize_embeddings=True)
        return [v.tolist() for v in vecs]
    # Lightweight deterministic fallback embedding (bag-of-chars trigram hash)
    dim = 128
    out: List[List[float]] = []
    for t in texts:
        v = [0.0] * dim
        low = t.lower()
        for i in range(max(1, len(low) - 2)):
            tri = low[i : i + 3]
            v[hash(tri) % dim] += 1.0
        norm = math.sqrt(sum(x * x for x in v)) or 1.0
        out.append([x / norm for x in v])
    return out


def _get_qdrant():
    try:
        from qdrant_client import QdrantClient
        from qdrant_client.models import Distance, VectorParams

        client = QdrantClient(
            url=settings.qdrant_url,
            api_key=settings.qdrant_api_key or None,
            timeout=5.0,
        )
        cols = [c.name for c in client.get_collections().collections]
        if settings.qdrant_collection not in cols:
            dim = len(_embed_texts(["dimension probe"])[0])
            client.create_collection(
                collection_name=settings.qdrant_collection,
                vectors_config=VectorParams(size=dim, distance=Distance.COSINE),
            )
        return client
    except Exception:
        return None


def index_document(title: str, doc_type: str, text: str) -> int:
    splitter = RecursiveCharacterTextSplitter(chunk_size=600, chunk_overlap=90)
    chunks = [c for c in splitter.split_text(text) if c.strip()]
    if not chunks:
        return 0

    vectors = _embed_texts(chunks)
    client = _get_qdrant()
    if client is not None:
        from qdrant_client.models import PointStruct

        points = [
            PointStruct(
                id=str(uuid.uuid4()),
                vector=vec,
                payload={"title": title, "doc_type": doc_type, "text": chunk},
            )
            for chunk, vec in zip(chunks, vectors)
        ]
        client.upsert(collection_name=settings.qdrant_collection, points=points)
    else:
        for chunk, vec in zip(chunks, vectors):
            _local_store.append({"title": title, "doc_type": doc_type, "text": chunk, "vector": vec})
    return len(chunks)


def search_documents(query: str, top_k: int = 4) -> List[Dict[str, Any]]:
    q_vec = _embed_texts([query])[0]
    client = _get_qdrant()
    if client is not None:
        hits = client.search(
            collection_name=settings.qdrant_collection,
            query_vector=q_vec,
            limit=top_k,
        )
        return [
            {
                "title": h.payload.get("title", "Document"),
                "doc_type": h.payload.get("doc_type", "HR_POLICY"),
                "text": h.payload.get("text", ""),
                "score": round(float(h.score), 4),
            }
            for h in hits
        ]

    scored = []
    for item in _local_store:
        sim = sum(a * b for a, b in zip(q_vec, item["vector"]))
        scored.append((sim, item))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [
        {
            "title": it["title"],
            "doc_type": it["doc_type"],
            "text": it["text"],
            "score": round(float(sim), 4),
        }
        for sim, it in scored[:top_k]
    ]


def answer_hr_question(question: str, top_k: int = 4) -> Dict[str, Any]:
    sources = search_documents(question, top_k=top_k)
    if not sources:
        return {
            "answer": "No HR policy or job description documents have been indexed yet. Upload a document to ask questions.",
            "sources": [],
        }

    context = "\n\n".join(f"[{s['title']} | {s['doc_type']}]\n{s['text']}" for s in sources)
    prompt = (
        "You are HireFlow AI's RAG-based HR Assistant. Answer the question strictly using the provided "
        "HR policy and job description excerpts. Cite document titles clearly.\n\n"
        f"Context:\n{context}\n\nQuestion: {question}"
    )
    llm_answer = invoke_llm_text(prompt)
    if llm_answer:
        return {"answer": llm_answer, "sources": sources}

    best = sources[0]
    fallback = (
        f"Based on **{best['title']}** ({best['doc_type']}):\n\n"
        f"{best['text']}\n\n"
        "(Configure `GEMINI_API_KEY` or `OPENAI_API_KEY` in `backend/.env` for full generative synthesis.)"
    )
    return {"answer": fallback, "sources": sources}
