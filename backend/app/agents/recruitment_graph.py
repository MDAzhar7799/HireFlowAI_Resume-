import json
import re
from typing import Any, Dict, List, TypedDict

from langgraph.graph import END, StateGraph

from app.services.llm_client import invoke_llm_text


class RecruitmentState(TypedDict):
    candidate_name: str
    candidate_email: str
    candidate_skills: List[str]
    candidate_exp: float
    resume_text: str
    job_title: str
    job_description: str
    required_skills: List[str]
    required_exp: float
    match_score: float
    score_explanation: Dict[str, Any]
    recommended_status: str
    recommended_action: str
    interview_questions: List[str]
    pending_action_type: str
    email_subject: str
    email_body: str


def _screen_candidate(state: RecruitmentState) -> Dict[str, Any]:
    req = [s.strip() for s in state["required_skills"] if s.strip()]
    cand_lower = {s.lower() for s in state["candidate_skills"]}
    resume_lower = state["resume_text"].lower()

    matched = []
    missing = []
    for sk in req:
        if sk.lower() in cand_lower or sk.lower() in resume_lower:
            matched.append(sk)
        else:
            missing.append(sk)

    skill_ratio = (len(matched) / len(req)) if req else 0.75
    exp_ratio = min(1.0, state["candidate_exp"] / max(1.0, state["required_exp"]))
    score = round(min(99.0, max(15.0, skill_ratio * 72.0 + exp_ratio * 28.0)), 1)

    explanation = {
        "matched_skills": matched,
        "missing_skills": missing,
        "experience_fit": f"{state['candidate_exp']} yrs vs {state['required_exp']} yrs required",
        "reasoning": (
            f"Matched {len(matched)}/{len(req) or 1} required skills "
            f"({', '.join(matched) if matched else 'general profile'}). "
            f"Experience: {state['candidate_exp']} years."
        ),
    }

    prompt = (
        "Score this candidate against the job description (0-100) and explain briefly in JSON: "
        '{"match_score": number, "reasoning": string}.\n'
        f"Job: {state['job_title']}\nRequired Skills: {req}\nRequired Exp: {state['required_exp']} yrs\n"
        f"Candidate Skills: {state['candidate_skills']}\nCandidate Exp: {state['candidate_exp']} yrs\n"
        f"Resume snippet: {state['resume_text'][:2000]}"
    )
    raw = invoke_llm_text(prompt)
    if raw:
        try:
            cleaned = re.sub(r"^```(?:json)?|```$", "", raw.strip(), flags=re.M).strip()
            parsed = json.loads(cleaned)
            if isinstance(parsed.get("match_score"), (int, float)):
                score = round(float(parsed["match_score"]), 1)
            if parsed.get("reasoning"):
                explanation["reasoning"] = str(parsed["reasoning"])
        except Exception:
            pass

    return {"match_score": score, "score_explanation": explanation}


def _evaluate_shortlist(state: RecruitmentState) -> Dict[str, Any]:
    score = state["match_score"]
    if score >= 75:
        return {
            "recommended_status": "Shortlisted",
            "recommended_action": "Approve & send interview invitation",
            "pending_action_type": "SEND_INTERVIEW_INVITE",
        }
    if score >= 55:
        return {
            "recommended_status": "Shortlisted",
            "recommended_action": "Review portfolio & shortlist for screening call",
            "pending_action_type": "SEND_INTERVIEW_INVITE",
        }
    return {
        "recommended_status": "Applied",
        "recommended_action": "Requires recruiter review before sending rejection",
        "pending_action_type": "SEND_REJECTION",
    }


def _generate_interview_plan(state: RecruitmentState) -> Dict[str, Any]:
    missing = state["score_explanation"].get("missing_skills", [])
    matched = state["score_explanation"].get("matched_skills", [])

    questions = [
        f"Walk us through a production system you built using {matched[0] if matched else 'your core stack'} for {state['job_title']}.",
        "How do you handle debugging, observability, and performance bottlenecks under tight deadlines?",
        f"Explain your approach to {missing[0] if missing else 'system scalability and testing'} in a team environment.",
        "Describe a trade-off you made between shipping fast and long-term maintainability.",
    ]

    prompt = (
        f"Generate 4 concise, role-specific interview questions for {state['job_title']} "
        f"given matched skills {matched} and gaps {missing}. Return a JSON array of 4 strings."
    )
    raw = invoke_llm_text(prompt)
    if raw:
        try:
            cleaned = re.sub(r"^```(?:json)?|```$", "", raw.strip(), flags=re.M).strip()
            parsed = json.loads(cleaned)
            if isinstance(parsed, list) and len(parsed) >= 3:
                questions = [str(q) for q in parsed[:5]]
        except Exception:
            pass

    return {"interview_questions": questions}


def _draft_communication(state: RecruitmentState) -> Dict[str, Any]:
    name = state["candidate_name"]
    job = state["job_title"]
    if state["pending_action_type"] == "SEND_INTERVIEW_INVITE":
        subject = f"Interview Invitation: {job} at HireFlow AI Partner"
        body = (
            f"Hi {name},\n\n"
            f"We were impressed by your background (Match Score: {state['match_score']}/100) "
            f"and would like to invite you to an interview for the {job} role.\n\n"
            "Please reply with your availability over the next 3 business days.\n\n"
            "Best regards,\nRecruitment Team"
        )
    else:
        subject = f"Update on your application for {job}"
        body = (
            f"Hi {name},\n\n"
            f"Thank you for applying for {job}. After reviewing your profile against our current requirements, "
            "we will not be moving forward at this stage, though we will keep your resume on file.\n\n"
            "Best regards,\nRecruitment Team"
        )
    return {"email_subject": subject, "email_body": body}


def build_recruitment_graph():
    graph = StateGraph(RecruitmentState)
    graph.add_node("screen_candidate", _screen_candidate)
    graph.add_node("evaluate_shortlist", _evaluate_shortlist)
    graph.add_node("generate_interview_plan", _generate_interview_plan)
    graph.add_node("draft_communication", _draft_communication)

    graph.set_entry_point("screen_candidate")
    graph.add_edge("screen_candidate", "evaluate_shortlist")
    graph.add_edge("evaluate_shortlist", "generate_interview_plan")
    graph.add_edge("generate_interview_plan", "draft_communication")
    graph.add_edge("draft_communication", END)
    return graph.compile()


recruitment_agent = build_recruitment_graph()
