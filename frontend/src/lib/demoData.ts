import type { AnalyticsData, ApprovalItem, Candidate, Job, RagDoc } from "./api";

export const DEMO_JOBS: Job[] = [
  {
    id: 1,
    title: "AI & Full-Stack Software Engineer",
    department: "AI Engineering",
    description:
      "Build agentic recruitment workflows using Python, FastAPI, LangGraph, LangChain, Qdrant vector search, PostgreSQL, and Next.js + TypeScript dashboards.",
    required_skills: ["Python", "FastAPI", "LangGraph", "LangChain", "Qdrant", "React", "Next.js", "PostgreSQL"],
    experience_years: 2.0,
  },
];

export const DEMO_CANDIDATES: Candidate[] = [
  {
    id: 4,
    job_id: 1,
    name: "Md Azhar",
    email: "mdazhark735@gmail.com",
    phone: "+91-7795828031",
    skills: ["Python", "JavaScript", "React", "Node.js", "LangChain", "LangGraph", "RAG", "TensorFlow", "Machine Learning", "NLP", "SQL", "GitHub"],
    experience_years: 1.5,
    summary: "AI & ML Engineer experienced in LangChain, LangGraph, RAG pipelines, TensorFlow, React, and Node.js.",
    resume_filename: "Azhar_CV ML.pdf",
    match_score: 88.5,
    score_explanation: {
      matched_skills: ["Python", "LangGraph", "LangChain", "React"],
      missing_skills: ["FastAPI", "Qdrant", "PostgreSQL"],
      experience_fit: "1.5 yrs vs 2.0 yrs required",
      reasoning: "Strong hands-on ML, LangGraph, LangChain, and React/Node.js project delivery.",
    },
    status: "Shortlisted",
    recommended_action: "Approve & send interview invitation",
    interview_questions: [
      "Walk us through your LangGraph + RAG pipeline architecture and how you evaluate retrieval quality.",
      "How do you structure full-stack React + Python AI services for low latency?",
      "Explain a challenging ML/NLP debugging issue you solved recently.",
    ],
  },
  {
    id: 1,
    job_id: 1,
    name: "Aarav Sharma",
    email: "aarav.sharma@example.com",
    phone: "+91-9876543210",
    skills: ["Python", "FastAPI", "LangGraph", "LangChain", "Qdrant", "Next.js", "PostgreSQL"],
    experience_years: 3.0,
    summary: "AI Engineer with 3 years building RAG pipelines, FastAPI microservices, and Next.js dashboards.",
    resume_filename: "aarav_sharma_resume.pdf",
    match_score: 91.5,
    score_explanation: {
      matched_skills: ["Python", "FastAPI", "LangGraph", "LangChain", "Qdrant", "Next.js", "PostgreSQL"],
      missing_skills: ["React"],
      experience_fit: "3.0 yrs vs 2.0 yrs required",
      reasoning: "Strong match across AI agent orchestration, vector search, and full-stack delivery.",
    },
    status: "Shortlisted",
    recommended_action: "Approve & send interview invitation",
    interview_questions: [
      "How did you design state persistence and human-in-the-loop approvals in LangGraph?",
      "How do you tune Qdrant chunking and embedding retrieval precision?",
      "Explain how you optimize FastAPI + PostgreSQL queries under load.",
    ],
  },
  {
    id: 2,
    job_id: 1,
    name: "Priya Nair",
    email: "priya.nair@example.com",
    phone: "+91-9123456780",
    skills: ["Python", "React", "Next.js", "TypeScript", "PostgreSQL", "Docker"],
    experience_years: 2.5,
    summary: "Full-stack engineer experienced in React, Next.js, Python APIs, and PostgreSQL.",
    resume_filename: "priya_nair_resume.pdf",
    match_score: 76.0,
    score_explanation: {
      matched_skills: ["Python", "React", "Next.js", "PostgreSQL"],
      missing_skills: ["FastAPI", "LangGraph", "LangChain", "Qdrant"],
      experience_fit: "2.5 yrs vs 2.0 yrs required",
      reasoning: "Strong frontend & Python fundamentals; needs ramp-up on LangGraph & Qdrant.",
    },
    status: "Interview",
    recommended_action: "Proceed with technical interview round",
    interview_questions: [
      "Describe your experience building type-safe Next.js dashboards with Recharts.",
      "How would you design a RAG pipeline for HR policy Q&A?",
    ],
  },
];

export const DEMO_APPROVALS: ApprovalItem[] = [
  {
    id: 1,
    candidate_id: 4,
    candidate_name: "Md Azhar",
    action_type: "SEND_INTERVIEW_INVITE",
    target_status: "Interview",
    email_subject: "Interview Invitation: AI & Full-Stack Software Engineer",
    email_body:
      "Hi Md Azhar,\n\nWe were impressed by your background (Match Score: 88.5/100) and would like to invite you to an interview for the AI & Full-Stack Software Engineer role.\n\nBest regards,\nRecruitment Team",
    status: "PENDING",
  },
  {
    id: 2,
    candidate_id: 1,
    candidate_name: "Aarav Sharma",
    action_type: "SEND_INTERVIEW_INVITE",
    target_status: "Interview",
    email_subject: "Interview Invitation: AI & Full-Stack Software Engineer",
    email_body:
      "Hi Aarav Sharma,\n\nWe were impressed by your background (Match Score: 91.5/100) and would like to invite you to an interview for AI & Full-Stack Software Engineer.\n\nBest regards,\nRecruitment Team",
    status: "PENDING",
  },
];

export const DEMO_RAG_DOCS: (RagDoc & { content: string })[] = [
  {
    id: 1,
    title: "HR Recruitment & Interview Policy",
    doc_type: "HR_POLICY",
    filename: "hr_policy.txt",
    chunk_count: 1,
    content:
      "HireFlow AI Recruitment & Interview Policy: 1. Candidates scoring 75+ are recommended for Shortlisted -> Technical Interview. 2. Recruiter approval is mandatory before sending any interview invitation or rejection email. 3. Technical interviews include 1 system design round, 1 Python/LangGraph coding round, and 1 culture fit round. 4. Remote and hybrid work options are available for all engineering roles.",
  },
];

export function computeAnalytics(cands: Candidate[], apprs: ApprovalItem[]): AnalyticsData {
  const stageMap: Record<string, number> = {
    Applied: 0,
    Shortlisted: 0,
    Interview: 0,
    Selected: 0,
    Rejected: 0,
  };
  const skillMap: Record<string, number> = {};
  for (const c of cands) {
    stageMap[c.status] = (stageMap[c.status] || 0) + 1;
    for (const sk of c.skills) {
      skillMap[sk] = (skillMap[sk] || 0) + 1;
    }
  }
  const avg = cands.length
    ? Math.round((cands.reduce((s, c) => s + c.match_score, 0) / cands.length) * 10) / 10
    : 0;
  return {
    total_candidates: cands.length,
    shortlisted_candidates: (stageMap.Shortlisted || 0) + (stageMap.Interview || 0) + (stageMap.Selected || 0),
    pending_approvals: apprs.filter((a) => a.status === "PENDING").length,
    avg_match_score: avg,
    pipeline_stages: Object.entries(stageMap).map(([stage, count]) => ({ stage, count })),
    skills_distribution: Object.entries(skillMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([skill, count]) => ({ skill, count })),
  };
}
