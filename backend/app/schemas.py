from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class JobCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    department: str = "Engineering"
    description: str = Field(..., min_length=10)
    required_skills: List[str] = Field(default_factory=list)
    experience_years: float = 2.0


class JobOut(BaseModel):
    id: int
    title: str
    department: str
    description: str
    required_skills: List[str]
    experience_years: float
    created_at: datetime

    class Config:
        from_attributes = True


class CandidateOut(BaseModel):
    id: int
    job_id: int
    name: str
    email: str
    phone: str
    skills: List[str]
    experience_years: float
    summary: str
    resume_filename: str
    match_score: float
    score_explanation: Dict[str, Any]
    status: str
    recommended_action: str
    interview_questions: List[str]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class CandidateStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(Applied|Shortlisted|Interview|Selected|Rejected)$")


class ApprovalOut(BaseModel):
    id: int
    candidate_id: int
    candidate_name: Optional[str] = None
    action_type: str
    target_status: str
    email_subject: str
    email_body: str
    status: str
    created_at: datetime
    resolved_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ApprovalDecision(BaseModel):
    decision: str = Field(..., pattern="^(APPROVED|REJECTED)$")
    email_subject: Optional[str] = None
    email_body: Optional[str] = None


class RagQuery(BaseModel):
    question: str = Field(..., min_length=2)
    top_k: int = Field(default=4, ge=1, le=10)


class RagTextUpload(BaseModel):
    title: str = Field(..., min_length=2)
    doc_type: str = Field(default="HR_POLICY", pattern="^(JD|HR_POLICY)$")
    content: str = Field(..., min_length=10)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3)
    password: str = Field(..., min_length=4)


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=140)
    email: str = Field(..., min_length=3)
    password: str = Field(..., min_length=4)


class AuthOut(BaseModel):
    token: str
    name: str
    email: str
    role: str
