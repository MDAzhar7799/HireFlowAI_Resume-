import io
import json
import re
from typing import Any, Dict, List

try:
    import fitz  # PyMuPDF
except ImportError:
    fitz = None

from app.services.llm_client import invoke_llm_text

KNOWN_SKILLS = [
    "Python", "JavaScript", "TypeScript", "React", "Next.js", "Node.js",
    "FastAPI", "Django", "Flask", "PostgreSQL", "MySQL", "MongoDB", "Redis",
    "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Git", "GitHub",
    "LangChain", "LangGraph", "Qdrant", "RAG", "Sentence Transformers",
    "PyTorch", "TensorFlow", "Machine Learning", "NLP", "REST API", "GraphQL",
    "Tailwind CSS", "SQL", "Linux", "CI/CD", "PyMuPDF",
]


def extract_text_from_pdf(file_bytes: bytes) -> str:
    if fitz is not None:
        doc = fitz.open(stream=file_bytes, filetype="pdf")
        pages = [page.get_text("text") for page in doc]
        doc.close()
        return "\n".join(pages).strip()
    from pypdf import PdfReader
    reader = PdfReader(io.BytesIO(file_bytes))
    return "\n".join((p.extract_text() or "") for p in reader.pages).strip()


def _heuristic_parse(text: str, filename: str) -> Dict[str, Any]:
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    name = lines[0][:80] if lines else filename.rsplit(".", 1)[0]
    if len(name.split()) > 5 or "@" in name:
        name = filename.rsplit(".", 1)[0].replace("_", " ").replace("-", " ").title()

    email_match = re.search(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", text)
    phone_match = re.search(r"(\+?\d[\d\s\-().]{7,}\d)", text)
    exp_match = re.search(r"(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\s*(?:of\s*)?(?:experience|exp)?", text, re.I)

    lower_text = text.lower()
    skills: List[str] = []
    for sk in KNOWN_SKILLS:
        if re.search(r"\b" + re.escape(sk.lower()) + r"\b", lower_text):
            skills.append(sk)

    summary = " ".join(lines[:4])[:400] if lines else "Candidate resume parsed via PyMuPDF."
    return {
        "name": name,
        "email": email_match.group(0) if email_match else "",
        "phone": phone_match.group(1).strip() if phone_match else "",
        "experience_years": float(exp_match.group(1)) if exp_match else 1.5,
        "skills": skills,
        "summary": summary,
    }


def parse_resume(file_bytes: bytes, filename: str) -> Dict[str, Any]:
    text = extract_text_from_pdf(file_bytes)
    base = _heuristic_parse(text, filename)

    prompt = (
        "Extract structured candidate details from this resume text as strict JSON with keys: "
        "name (string), email (string), phone (string), experience_years (number), "
        "skills (array of strings), summary (short 2-sentence string).\n\n"
        f"Resume:\n{text[:4500]}"
    )
    raw = invoke_llm_text(prompt)
    if raw:
        try:
            cleaned = re.sub(r"^```(?:json)?|```$", "", raw.strip(), flags=re.M).strip()
            parsed = json.loads(cleaned)
            for k in ("name", "email", "phone", "experience_years", "skills", "summary"):
                if parsed.get(k):
                    base[k] = parsed[k]
        except Exception:
            pass

    base["resume_text"] = text
    return base
