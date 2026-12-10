export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface Job {
  id: number;
  title: string;
  department: string;
  description: string;
  required_skills: string[];
  experience_years: number;
}

export interface Candidate {
  id: number;
  job_id: number;
  name: string;
  email: string;
  phone: string;
  skills: string[];
  experience_years: number;
  summary: string;
  resume_filename: string;
  match_score: number;
  score_explanation: {
    matched_skills?: string[];
    missing_skills?: string[];
    experience_fit?: string;
    reasoning?: string;
  };
  status: "Applied" | "Shortlisted" | "Interview" | "Selected" | "Rejected";
  recommended_action: string;
  interview_questions: string[];
}

export interface ApprovalItem {
  id: number;
  candidate_id: number;
  candidate_name?: string;
  action_type: string;
  target_status: string;
  email_subject: string;
  email_body: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
}

export interface AnalyticsData {
  total_candidates: number;
  shortlisted_candidates: number;
  pending_approvals: number;
  avg_match_score: number;
  pipeline_stages: { stage: string; count: number }[];
  skills_distribution: { skill: string; count: number }[];
}

export interface RagDoc {
  id: number;
  title: string;
  doc_type: string;
  filename: string;
  chunk_count: number;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}
