from collections import Counter
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import hashlib
import hmac
import os
from typing import List

from fastapi import BackgroundTasks, Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.agents.recruitment_graph import recruitment_agent
from app.config import settings
from app.database import Base, SessionLocal, engine, get_db
from app.models import Candidate, JobDescription, KnowledgeDocument, PendingApproval, User
from app.schemas import (
    ApprovalDecision,
    ApprovalOut,
    AuthOut,
    CandidateOut,
    CandidateStatusUpdate,
    JobCreate,
    JobOut,
    LoginRequest,
    RagQuery,
    RagTextUpload,
    RegisterRequest,
)
from app.services.resume_parser import extract_text_from_pdf, parse_resume
from app.services.vector_store import answer_hr_question, index_document


def _run_agent_for_candidate(candidate_id: int) -> None:
    db = SessionLocal()
    try:
        cand = db.query(Candidate).filter(Candidate.id == candidate_id).first()
        if not cand or not cand.job:
            return
        job = cand.job
        result = recruitment_agent.invoke({
            "candidate_name": cand.name,
            "candidate_email": cand.email,
            "candidate_skills": cand.skills or [],
            "candidate_exp": cand.experience_years or 0.0,
            "resume_text": cand.resume_text or "",
            "job_title": job.title,
            "job_description": job.description,
            "required_skills": job.required_skills or [],
            "required_exp": job.experience_years or 2.0,
            "match_score": 0.0,
            "score_explanation": {},
            "recommended_status": "Applied",
            "recommended_action": "",
            "interview_questions": [],
            "pending_action_type": "SEND_INTERVIEW_INVITE",
            "email_subject": "",
            "email_body": "",
        })

        cand.match_score = result["match_score"]
        cand.score_explanation = result["score_explanation"]
        cand.status = result["recommended_status"]
        cand.recommended_action = result["recommended_action"]
        cand.interview_questions = result["interview_questions"]

        target_status = "Interview" if result["pending_action_type"] == "SEND_INTERVIEW_INVITE" else "Rejected"
        existing = (
            db.query(PendingApproval)
            .filter(PendingApproval.candidate_id == cand.id, PendingApproval.status == "PENDING")
            .first()
        )
        if not existing:
            db.add(PendingApproval(
                candidate_id=cand.id,
                action_type=result["pending_action_type"],
                target_status=target_status,
                email_subject=result["email_subject"],
                email_body=result["email_body"],
                status="PENDING",
            ))
        db.commit()
    finally:
        db.close()


def _hash_password(password: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), b"hireflow-salt", 100000).hex()


def _make_token(email: str) -> str:
    return hmac.new(b"hireflow-secret-key", email.encode("utf-8"), hashlib.sha256).hexdigest()


def _seed_initial_data() -> None:
    db = SessionLocal()
    try:
        if db.query(User).count() == 0:
            db.add(User(
                name="Azhar (Recruiter)",
                email="recruiter@hireflow.ai",
                password_hash=_hash_password("hireflow123"),
                role="Lead Recruiter",
            ))
            db.commit()
        if db.query(JobDescription).count() == 0:
            job = JobDescription(
                title="AI & Full-Stack Software Engineer",
                department="AI Engineering",
                description=(
                    "Build agentic recruitment workflows using Python, FastAPI, LangGraph, LangChain, "
                    "Qdrant vector search, PostgreSQL, and Next.js + TypeScript dashboards."
                ),
                required_skills=["Python", "FastAPI", "LangGraph", "LangChain", "Qdrant", "React", "Next.js", "PostgreSQL"],
                experience_years=2.0,
            )
            db.add(job)
            db.commit()
            db.refresh(job)

            demo_policy = (
                "HireFlow AI Recruitment & Interview Policy:\n"
                "1. All candidates scoring 75+ are recommended for Shortlisted -> Technical Interview.\n"
                "2. Recruiter approval is mandatory before sending any interview invitation or rejection email.\n"
                "3. Technical interviews include 1 system design round, 1 Python/LangGraph coding round, and 1 culture fit round.\n"
                "4. Remote and hybrid work options are available for all engineering roles with flexible core hours."
            )
            chunks = index_document("HR Recruitment & Interview Policy", "HR_POLICY", demo_policy)
            db.add(KnowledgeDocument(
                title="HR Recruitment & Interview Policy",
                doc_type="HR_POLICY",
                filename="hr_policy.txt",
                chunk_count=chunks,
            ))

            c1 = Candidate(
                job_id=job.id,
                name="Aarav Sharma",
                email="aarav.sharma@example.com",
                phone="+91-9876543210",
                skills=["Python", "FastAPI", "LangGraph", "LangChain", "Qdrant", "Next.js", "PostgreSQL"],
                experience_years=3.0,
                summary="AI Engineer with 3 years building RAG pipelines, FastAPI microservices, and Next.js dashboards.",
                resume_text="Aarav Sharma. 3 years experience in Python, FastAPI, LangGraph, LangChain, Qdrant, Next.js, PostgreSQL.",
                resume_filename="aarav_sharma_resume.pdf",
                match_score=91.5,
                score_explanation={
                    "matched_skills": ["Python", "FastAPI", "LangGraph", "LangChain", "Qdrant", "Next.js", "PostgreSQL"],
                    "missing_skills": ["React"],
                    "experience_fit": "3.0 yrs vs 2.0 yrs required",
                    "reasoning": "Strong match across AI agent orchestration, vector search, and full-stack delivery.",
                },
                status="Shortlisted",
                recommended_action="Approve & send interview invitation",
                interview_questions=[
                    "How did you design state persistence and human-in-the-loop approvals in LangGraph?",
                    "How do you tune Qdrant chunking and embedding retrieval precision?",
                    "Explain how you optimize FastAPI + PostgreSQL queries under load.",
                ],
            )
            c2 = Candidate(
                job_id=job.id,
                name="Priya Nair",
                email="priya.nair@example.com",
                phone="+91-9123456780",
                skills=["Python", "React", "Next.js", "TypeScript", "PostgreSQL", "Docker"],
                experience_years=2.5,
                summary="Full-stack engineer experienced in React, Next.js, Python APIs, and PostgreSQL.",
                resume_text="Priya Nair. 2.5 years experience in Python, React, Next.js, TypeScript, PostgreSQL, Docker.",
                resume_filename="priya_nair_resume.pdf",
                match_score=76.0,
                score_explanation={
                    "matched_skills": ["Python", "React", "Next.js", "PostgreSQL"],
                    "missing_skills": ["FastAPI", "LangGraph", "LangChain", "Qdrant"],
                    "experience_fit": "2.5 yrs vs 2.0 yrs required",
                    "reasoning": "Strong frontend & Python fundamentals; needs ramp-up on LangGraph & Qdrant.",
                },
                status="Interview",
                recommended_action="Proceed with technical interview round",
                interview_questions=[
                    "Describe your experience building type-safe Next.js dashboards with Recharts.",
                    "How would you design a RAG pipeline for HR policy Q&A?",
                ],
            )
            db.add_all([c1, c2])
            db.commit()
            db.refresh(c1)

            db.add(PendingApproval(
                candidate_id=c1.id,
                action_type="SEND_INTERVIEW_INVITE",
                target_status="Interview",
                email_subject="Interview Invitation: AI & Full-Stack Software Engineer",
                email_body=(
                    "Hi Aarav Sharma,\n\nWe were impressed by your background (Match Score: 91.5/100) "
                    "and would like to invite you to an interview for AI & Full-Stack Software Engineer.\n\n"
                    "Best regards,\nRecruitment Team"
                ),
                status="PENDING",
            ))
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_: FastAPI):
    os.makedirs(settings.upload_dir, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    _seed_initial_data()
    yield


app = FastAPI(title="HireFlow AI API", version="1.0.0", lifespan=lifespan)

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "service": "HireFlow AI"}


@app.post("/api/auth/register", response_model=AuthOut)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    user = User(
        name=payload.name.strip(),
        email=email,
        password_hash=_hash_password(payload.password),
        role="Recruiter",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return AuthOut(token=_make_token(user.email), name=user.name, email=user.email, role=user.role)


@app.post("/api/auth/login", response_model=AuthOut)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or user.password_hash != _hash_password(payload.password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return AuthOut(token=_make_token(user.email), name=user.name, email=user.email, role=user.role)


@app.get("/api/jobs", response_model=List[JobOut])
def list_jobs(db: Session = Depends(get_db)):
    return db.query(JobDescription).order_by(JobDescription.id.desc()).all()


@app.post("/api/jobs", response_model=JobOut)
def create_job(payload: JobCreate, db: Session = Depends(get_db)):
    job = JobDescription(**payload.model_dump())
    db.add(job)
    db.commit()
    db.refresh(job)
    index_document(f"JD: {job.title}", "JD", f"{job.title}\nSkills: {', '.join(job.required_skills)}\n{job.description}")
    return job


@app.get("/api/candidates", response_model=List[CandidateOut])
def list_candidates(db: Session = Depends(get_db)):
    return db.query(Candidate).order_by(Candidate.match_score.desc(), Candidate.id.desc()).all()


@app.post("/api/candidates/upload", response_model=CandidateOut)
async def upload_candidate_resume(
    background_tasks: BackgroundTasks,
    job_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    job = db.query(JobDescription).filter(JobDescription.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job description not found")
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF resumes are supported")

    raw = await file.read()
    parsed = parse_resume(raw, file.filename)

    cand = Candidate(
        job_id=job.id,
        name=parsed["name"],
        email=parsed["email"],
        phone=parsed["phone"],
        skills=parsed["skills"],
        experience_years=parsed["experience_years"],
        summary=parsed["summary"],
        resume_text=parsed["resume_text"],
        resume_filename=file.filename,
        status="Applied",
        recommended_action="AI screening in progress...",
    )
    db.add(cand)
    db.commit()
    db.refresh(cand)

    background_tasks.add_task(_run_agent_for_candidate, cand.id)
    return cand


@app.post("/api/candidates/{candidate_id}/analyze", response_model=CandidateOut)
def reanalyze_candidate(candidate_id: int, db: Session = Depends(get_db)):
    cand = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate not found")
    _run_agent_for_candidate(candidate_id)
    db.refresh(cand)
    return cand


@app.patch("/api/candidates/{candidate_id}/status", response_model=CandidateOut)
def update_candidate_status(candidate_id: int, payload: CandidateStatusUpdate, db: Session = Depends(get_db)):
    cand = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate not found")
    cand.status = payload.status
    db.commit()
    db.refresh(cand)
    return cand


@app.get("/api/approvals", response_model=List[ApprovalOut])
def list_approvals(db: Session = Depends(get_db)):
    rows = db.query(PendingApproval).order_by(PendingApproval.id.desc()).all()
    out = []
    for r in rows:
        out.append(ApprovalOut(
            id=r.id,
            candidate_id=r.candidate_id,
            candidate_name=r.candidate.name if r.candidate else None,
            action_type=r.action_type,
            target_status=r.target_status,
            email_subject=r.email_subject,
            email_body=r.email_body,
            status=r.status,
            created_at=r.created_at,
            resolved_at=r.resolved_at,
        ))
    return out


@app.post("/api/approvals/{approval_id}/decide", response_model=ApprovalOut)
def decide_approval(approval_id: int, payload: ApprovalDecision, db: Session = Depends(get_db)):
    appr = db.query(PendingApproval).filter(PendingApproval.id == approval_id).first()
    if not appr:
        raise HTTPException(status_code=404, detail="Approval item not found")

    if payload.email_subject:
        appr.email_subject = payload.email_subject
    if payload.email_body:
        appr.email_body = payload.email_body
    appr.status = payload.decision
    appr.resolved_at = datetime.now(timezone.utc)

    if payload.decision == "APPROVED" and appr.candidate:
        appr.candidate.status = appr.target_status
        appr.candidate.recommended_action = f"Approved: {appr.action_type} dispatched"

    db.commit()
    db.refresh(appr)
    return ApprovalOut(
        id=appr.id,
        candidate_id=appr.candidate_id,
        candidate_name=appr.candidate.name if appr.candidate else None,
        action_type=appr.action_type,
        target_status=appr.target_status,
        email_subject=appr.email_subject,
        email_body=appr.email_body,
        status=appr.status,
        created_at=appr.created_at,
        resolved_at=appr.resolved_at,
    )


@app.get("/api/rag/documents")
def list_rag_documents(db: Session = Depends(get_db)):
    return db.query(KnowledgeDocument).order_by(KnowledgeDocument.id.desc()).all()


@app.post("/api/rag/documents/text")
def upload_rag_text(payload: RagTextUpload, db: Session = Depends(get_db)):
    chunks = index_document(payload.title, payload.doc_type, payload.content)
    doc = KnowledgeDocument(
        title=payload.title,
        doc_type=payload.doc_type,
        filename=f"{payload.title.lower().replace(' ', '_')}.txt",
        chunk_count=chunks,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


@app.post("/api/rag/documents/pdf")
async def upload_rag_pdf(
    title: str = Form(...),
    doc_type: str = Form("HR_POLICY"),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    raw = await file.read()
    text = extract_text_from_pdf(raw)
    chunks = index_document(title, doc_type, text)
    doc = KnowledgeDocument(title=title, doc_type=doc_type, filename=file.filename, chunk_count=chunks)
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


@app.post("/api/rag/ask")
def rag_ask(payload: RagQuery):
    return answer_hr_question(payload.question, top_k=payload.top_k)


@app.get("/api/analytics/dashboard")
def dashboard_analytics(db: Session = Depends(get_db)):
    candidates = db.query(Candidate).all()
    pending_count = db.query(PendingApproval).filter(PendingApproval.status == "PENDING").count()

    stage_counts = Counter(c.status for c in candidates)
    skill_counts = Counter()
    for c in candidates:
        for sk in (c.skills or []):
            skill_counts[sk] += 1

    avg_score = round(sum(c.match_score for c in candidates) / len(candidates), 1) if candidates else 0.0
    shortlisted = stage_counts.get("Shortlisted", 0) + stage_counts.get("Interview", 0) + stage_counts.get("Selected", 0)

    return {
        "total_candidates": len(candidates),
        "shortlisted_candidates": shortlisted,
        "pending_approvals": pending_count,
        "avg_match_score": avg_score,
        "pipeline_stages": [
            {"stage": st, "count": stage_counts.get(st, 0)}
            for st in ["Applied", "Shortlisted", "Interview", "Selected", "Rejected"]
        ],
        "skills_distribution": [
            {"skill": sk, "count": cnt}
            for sk, cnt in skill_counts.most_common(10)
        ],
    }
