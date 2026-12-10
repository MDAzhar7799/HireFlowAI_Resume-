from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class JobDescription(Base):
    __tablename__ = "job_descriptions"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    department = Column(String(120), default="Engineering")
    description = Column(Text, nullable=False)
    required_skills = Column(JSON, default=list)
    experience_years = Column(Float, default=2.0)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    candidates = relationship("Candidate", back_populates="job", cascade="all, delete-orphan")


class Candidate(Base):
    __tablename__ = "candidates"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("job_descriptions.id"), nullable=False)
    name = Column(String(180), nullable=False)
    email = Column(String(180), default="")
    phone = Column(String(60), default="")
    skills = Column(JSON, default=list)
    experience_years = Column(Float, default=0.0)
    summary = Column(Text, default="")
    resume_text = Column(Text, nullable=False)
    resume_filename = Column(String(255), default="")
    match_score = Column(Float, default=0.0)
    score_explanation = Column(JSON, default=dict)
    status = Column(String(40), default="Applied", index=True)
    recommended_action = Column(String(255), default="")
    interview_questions = Column(JSON, default=list)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    job = relationship("JobDescription", back_populates="candidates")
    approvals = relationship("PendingApproval", back_populates="candidate", cascade="all, delete-orphan")


class PendingApproval(Base):
    __tablename__ = "pending_approvals"

    id = Column(Integer, primary_key=True, index=True)
    candidate_id = Column(Integer, ForeignKey("candidates.id"), nullable=False)
    action_type = Column(String(60), nullable=False)  # SEND_INTERVIEW_INVITE | SEND_REJECTION
    target_status = Column(String(40), nullable=False)  # Interview | Rejected
    email_subject = Column(String(255), nullable=False)
    email_body = Column(Text, nullable=False)
    status = Column(String(30), default="PENDING", index=True)  # PENDING | APPROVED | REJECTED
    created_at = Column(DateTime(timezone=True), default=utcnow)
    resolved_at = Column(DateTime(timezone=True), nullable=True)

    candidate = relationship("Candidate", back_populates="approvals")


class KnowledgeDocument(Base):
    __tablename__ = "knowledge_documents"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(220), nullable=False)
    doc_type = Column(String(40), default="HR_POLICY")  # JD | HR_POLICY
    filename = Column(String(255), default="")
    chunk_count = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(140), nullable=False)
    email = Column(String(180), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(40), default="Recruiter")
    created_at = Column(DateTime(timezone=True), default=utcnow)
