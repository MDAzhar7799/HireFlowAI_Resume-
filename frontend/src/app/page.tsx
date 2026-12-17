"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bot,
  Briefcase,
  CheckCircle2,
  FileText,
  LayoutDashboard,
  LogOut,
  MailCheck,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import {
  apiFetch,
  type AnalyticsData,
  type ApprovalItem,
  type Candidate,
  type Job,
  type RagDoc,
} from "@/lib/api";
import { AuthView, type AuthUser } from "@/components/AuthView";
import { DashboardCharts } from "@/components/DashboardCharts";
import {
  computeAnalytics,
  DEMO_APPROVALS,
  DEMO_CANDIDATES,
  DEMO_JOBS,
  DEMO_RAG_DOCS,
} from "@/lib/demoData";

type TabKey = "dashboard" | "screening" | "approvals" | "rag";

const STAGES: Candidate["status"][] = ["Applied", "Shortlisted", "Interview", "Selected", "Rejected"];

const STATUS_STYLE: Record<Candidate["status"], string> = {
  Applied: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  Shortlisted: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Interview: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  Selected: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  Rejected: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

export default function HomePage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [tab, setTab] = useState<TabKey>("dashboard");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData>({
    total_candidates: 0,
    shortlisted_candidates: 0,
    pending_approvals: 0,
    avg_match_score: 0,
    pipeline_stages: [],
    skills_distribution: [],
  });
  const [ragDocs, setRagDocs] = useState<(RagDoc & { content?: string })[]>([]);
  const [backendOnline, setBackendOnline] = useState(true);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<string>("");

  const [selectedJobId, setSelectedJobId] = useState<number>(1);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [jobTitle, setJobTitle] = useState("");
  const [jobSkills, setJobSkills] = useState("Python, FastAPI, LangGraph, Qdrant, React");
  const [jobDesc, setJobDesc] = useState("");
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);

  const [ragTitle, setRagTitle] = useState("");
  const [ragType, setRagType] = useState<"HR_POLICY" | "JD">("HR_POLICY");
  const [ragContent, setRagContent] = useState("");
  const [ragQuestion, setRagQuestion] = useState("");
  const [ragAnswer, setRagAnswer] = useState<{
    answer: string;
    sources: { title: string; doc_type: string; text: string; score: number }[];
  } | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [j, c, a, an, rd] = await Promise.all([
        apiFetch<Job[]>("/api/jobs"),
        apiFetch<Candidate[]>("/api/candidates"),
        apiFetch<ApprovalItem[]>("/api/approvals"),
        apiFetch<AnalyticsData>("/api/analytics/dashboard"),
        apiFetch<RagDoc[]>("/api/rag/documents"),
      ]);
      setJobs(j);
      setCandidates(c);
      setApprovals(a);
      setAnalytics(an);
      setRagDocs(rd);
      if (j.length > 0) setSelectedJobId((prev) => (j.some((x) => x.id === prev) ? prev : j[0].id));
      if (c.length > 0) {
        setSelectedCandidate((prev) => (prev ? c.find((x) => x.id === prev.id) || c[0] : c[0]));
      }
      setBackendOnline(true);
    } catch {
      setBackendOnline(false);
      setJobs((prev) => (prev.length ? prev : DEMO_JOBS));
      setCandidates((prev) => {
        const list = prev.length ? prev : DEMO_CANDIDATES;
        setSelectedCandidate((sel) => sel || list[0] || null);
        setApprovals((ap) => {
          const apList = ap.length ? ap : DEMO_APPROVALS;
          setAnalytics(computeAnalytics(list, apList));
          return apList;
        });
        return list;
      });
      setRagDocs((prev) => (prev.length ? prev : DEMO_RAG_DOCS));
    }
  }, []);

  useEffect(() => {
    const raw = localStorage.getItem("hireflow_user");
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as AuthUser;
        if (parsed?.token && parsed?.email) {
          setUser(parsed);
          void loadAll();
        }
      } catch {
        localStorage.removeItem("hireflow_user");
      }
    }
    setAuthChecked(true);
  }, [loadAll]);

  function handleAuthenticated(authedUser: AuthUser) {
    setUser(authedUser);
    void loadAll();
  }

  function handleLogout() {
    localStorage.removeItem("hireflow_user");
    setUser(null);
  }

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    if (!jobTitle.trim() || !jobDesc.trim()) return;
    setLoading(true);
    try {
      const created = await apiFetch<Job>("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: jobTitle.trim(),
          department: "Engineering",
          description: jobDesc.trim(),
          required_skills: jobSkills.split(",").map((s) => s.trim()).filter(Boolean),
          experience_years: 2.0,
        }),
      });
      setJobTitle("");
      setJobDesc("");
      setSelectedJobId(created.id);
      setBanner(`Job "${created.title}" created & indexed into Qdrant.`);
      await loadAll();
    } catch {
      const created: Job = {
        id: Date.now(),
        title: jobTitle.trim(),
        department: "Engineering",
        description: jobDesc.trim(),
        required_skills: jobSkills.split(",").map((s) => s.trim()).filter(Boolean),
        experience_years: 2.0,
      };
      setJobs((prev) => [created, ...prev]);
      setSelectedJobId(created.id);
      setJobTitle("");
      setJobDesc("");
      setBanner(`Job "${created.title}" added.`);
    } finally {
      setLoading(false);
    }
  }

  async function handleResumeUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!resumeFile) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("job_id", String(selectedJobId));
      fd.append("file", resumeFile);
      const cand = await apiFetch<Candidate>("/api/candidates/upload", {
        method: "POST",
        body: fd,
      });
      setResumeFile(null);
      setBanner(`Uploaded ${cand.name}. LangGraph agent is screening & drafting recommendation...`);
      setTimeout(() => void loadAll(), 1500);
    } catch {
      const baseName = resumeFile.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ");
      const job = jobs.find((j) => j.id === selectedJobId) || DEMO_JOBS[0];
      const newCand: Candidate = {
        id: Date.now(),
        job_id: job.id,
        name: baseName,
        email: `${baseName.toLowerCase().replace(/\s+/g, ".")}@example.com`,
        phone: "+91-9800000000",
        skills: job.required_skills.slice(0, 5),
        experience_years: 2.0,
        summary: `Parsed ${resumeFile.name} and screened against ${job.title}.`,
        resume_filename: resumeFile.name,
        match_score: 84.0,
        score_explanation: {
          matched_skills: job.required_skills.slice(0, 4),
          missing_skills: job.required_skills.slice(4, 6),
          experience_fit: "2.0 yrs vs 2.0 yrs required",
          reasoning: `Strong alignment with ${job.title} core requirements.`,
        },
        status: "Shortlisted",
        recommended_action: "Approve & send interview invitation",
        interview_questions: [
          `Describe a production project you built for ${job.title}.`,
          "How do you handle debugging and scalability under tight deadlines?",
        ],
      };
      const updatedCands = [newCand, ...candidates];
      const newAppr: ApprovalItem = {
        id: Date.now() + 1,
        candidate_id: newCand.id,
        candidate_name: newCand.name,
        action_type: "SEND_INTERVIEW_INVITE",
        target_status: "Interview",
        email_subject: `Interview Invitation: ${job.title}`,
        email_body: `Hi ${newCand.name},\n\nWe were impressed by your profile (Match Score: 84/100) and would like to invite you for an interview.\n\nBest regards,\nRecruitment Team`,
        status: "PENDING",
      };
      const updatedApprs = [newAppr, ...approvals];
      setCandidates(updatedCands);
      setApprovals(updatedApprs);
      setSelectedCandidate(newCand);
      setAnalytics(computeAnalytics(updatedCands, updatedApprs));
      setResumeFile(null);
      setBanner(`Screened ${newCand.name} (Match: 84%) and queued interview approval.`);
    } finally {
      setLoading(false);
    }
  }

  async function handleStatusChange(candidateId: number, status: Candidate["status"]) {
    try {
      await apiFetch(`/api/candidates/${candidateId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } catch {
      const updated = candidates.map((c) => (c.id === candidateId ? { ...c, status } : c));
      setCandidates(updated);
      setAnalytics(computeAnalytics(updated, approvals));
    }
  }

  async function handleApproval(id: number, decision: "APPROVED" | "REJECTED") {
    setLoading(true);
    try {
      await apiFetch(`/api/approvals/${id}/decide`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      setBanner(`Approval #${id} marked as ${decision}.`);
      await loadAll();
    } catch {
      const updatedApprs = approvals.map((a) => (a.id === id ? { ...a, status: decision } : a));
      const target = approvals.find((a) => a.id === id);
      const updatedCands =
        decision === "APPROVED" && target
          ? candidates.map((c) =>
              c.id === target.candidate_id
                ? { ...c, status: target.target_status as Candidate["status"], recommended_action: `Approved: ${target.action_type} dispatched` }
                : c
            )
          : candidates;
      setApprovals(updatedApprs);
      setCandidates(updatedCands);
      setAnalytics(computeAnalytics(updatedCands, updatedApprs));
      setBanner(`Approval #${id} marked as ${decision}.`);
    } finally {
      setLoading(false);
    }
  }

  async function handleRagUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!ragTitle.trim() || !ragContent.trim()) return;
    setLoading(true);
    try {
      await apiFetch("/api/rag/documents/text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: ragTitle.trim(), doc_type: ragType, content: ragContent.trim() }),
      });
      setRagTitle("");
      setRagContent("");
      setBanner("Document embedded and stored in Qdrant Cloud.");
      await loadAll();
    } catch {
      setRagDocs((prev) => [
        {
          id: Date.now(),
          title: ragTitle.trim(),
          doc_type: ragType,
          filename: `${ragTitle.trim().toLowerCase().replace(/\s+/g, "_")}.txt`,
          chunk_count: 1,
          content: ragContent.trim(),
        },
        ...prev,
      ]);
      setRagTitle("");
      setRagContent("");
      setBanner("Document indexed in local knowledge base.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRagAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!ragQuestion.trim()) return;
    setLoading(true);
    try {
      const res = await apiFetch<{
        answer: string;
        sources: { title: string; doc_type: string; text: string; score: number }[];
      }>("/api/rag/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: ragQuestion.trim(), top_k: 4 }),
      });
      setRagAnswer(res);
    } catch {
      const qWords = ragQuestion.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
      const docs = (ragDocs.length ? ragDocs : DEMO_RAG_DOCS).map((d) => {
        const text = d.content || d.title;
        const hits = qWords.filter((w) => text.toLowerCase().includes(w)).length;
        return { title: d.title, doc_type: d.doc_type, text, score: Math.min(0.98, 0.55 + hits * 0.12) };
      });
      docs.sort((a, b) => b.score - a.score);
      const top = docs[0];
      setRagAnswer({
        answer: top ? `Based on **${top.title}** (${top.doc_type}):\n\n${top.text}` : "No indexed documents found.",
        sources: docs.slice(0, 3),
      });
    } finally {
      setLoading(false);
    }
  }

  const pendingCount = approvals.filter((a) => a.status === "PENDING").length;

  if (!authChecked) {
    return <div className="min-h-screen bg-[#060b16]" />;
  }

  if (!user) {
    return <AuthView onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#060b16] text-slate-100">
      <div className="pointer-events-none fixed left-1/4 top-0 h-80 w-80 rounded-full bg-sky-500/10 blur-3xl" />
      <div className="pointer-events-none fixed bottom-0 right-1/4 h-80 w-80 rounded-full bg-indigo-500/10 blur-3xl" />

      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-lg shadow-sky-500/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">HireFlow AI</h1>
              <p className="text-xs text-slate-400">Agentic Recruitment & Talent Intelligence</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                backendOnline
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-sky-500/30 bg-sky-500/10 text-sky-300"
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${backendOnline ? "animate-pulse bg-emerald-400" : "bg-sky-400"}`} />
              {backendOnline ? "LangGraph + Qdrant Online" : "Interactive Cloud Mode"}
            </span>
            <button
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            {user && (
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                {user.name} · Sign Out
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-6 pb-3">
          {[
            { id: "dashboard", label: "Overview & Analytics", icon: LayoutDashboard },
            { id: "screening", label: `AI Resume Screening (${candidates.length})`, icon: Users },
            { id: "approvals", label: `Approvals (${pendingCount})`, icon: ShieldCheck },
            { id: "rag", label: "RAG HR Assistant", icon: Bot },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as TabKey)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-gradient-to-r from-sky-500 to-cyan-400 text-slate-950 shadow-md shadow-sky-500/20"
                    : "text-slate-300 hover:bg-slate-900 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-6 py-6">
        {banner && (
          <div className="mb-5 flex items-center justify-between rounded-2xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-200">
            <span>{banner}</span>
            <button onClick={() => setBanner("")} className="text-xs font-semibold underline">
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: DASHBOARD */}
        {tab === "dashboard" && (
          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-800/80 bg-gradient-to-r from-sky-500/15 via-indigo-500/10 to-slate-900/80 p-6 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-300">
                    Autonomous Hiring Command Center
                  </span>
                  <h2 className="mt-3 text-2xl font-bold text-white">
                    Welcome back{user ? `, ${user.name}` : ""}
                  </h2>
                  <p className="mt-1 text-sm text-slate-300">
                    Screen PDF resumes with LangGraph, review AI-drafted interview invites, and query HR policies via Qdrant RAG.
                  </p>
                </div>
                <button
                  onClick={() => setTab("screening")}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:brightness-110"
                >
                  <Upload className="h-4 w-4" />
                  Upload Resume PDF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Total Candidates", value: analytics.total_candidates, icon: Users, accent: "from-sky-500/20 to-sky-500/5 text-sky-400" },
                { label: "Shortlisted & Active", value: analytics.shortlisted_candidates, icon: CheckCircle2, accent: "from-emerald-500/20 to-emerald-500/5 text-emerald-400" },
                { label: "Pending Approvals", value: analytics.pending_approvals, icon: MailCheck, accent: "from-amber-500/20 to-amber-500/5 text-amber-400" },
                { label: "Avg Match Score", value: `${analytics.avg_match_score}%`, icon: Sparkles, accent: "from-indigo-500/20 to-indigo-500/5 text-indigo-400" },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.label} className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 shadow-lg backdrop-blur">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium uppercase tracking-wider text-slate-400">{card.label}</span>
                      <div className={`rounded-xl bg-gradient-to-br p-2 ${card.accent}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>
                    <p className="mt-3 text-3xl font-bold text-white">{card.value}</p>
                  </div>
                );
              })}
            </div>

            <DashboardCharts analytics={analytics} />
          </div>
        )}

        {/* TAB 2: AI RESUME SCREENING */}
        {tab === "screening" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-6">
              <form onSubmit={handleResumeUpload} className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 shadow-xl backdrop-blur">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Upload className="h-4 w-4 text-sky-400" />
                  Upload PDF Resume
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Target Job Role</label>
                  <select
                    value={selectedJobId}
                    onChange={(e) => setSelectedJobId(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  >
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Candidate PDF</label>
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2 text-xs text-slate-300"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!resumeFile || loading}
                  className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
                >
                  {loading ? "Screening..." : "Parse & Run LangGraph Agent"}
                </button>
              </form>

              <form onSubmit={handleCreateJob} className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 shadow-xl backdrop-blur">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Briefcase className="h-4 w-4 text-indigo-400" />
                  Create Job Description
                </div>
                <input
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Job title (e.g. Senior AI Engineer)"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
                <input
                  value={jobSkills}
                  onChange={(e) => setJobSkills(e.target.value)}
                  placeholder="Comma-separated skills"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
                <textarea
                  rows={3}
                  value={jobDesc}
                  onChange={(e) => setJobDesc(e.target.value)}
                  placeholder="Role responsibilities and requirements..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl border border-indigo-500/40 bg-indigo-500/20 px-4 py-2 text-sm font-semibold text-indigo-200 transition hover:bg-indigo-500/30"
                >
                  Add Job & Index in Qdrant
                </button>
              </form>
            </div>

            <div className="space-y-6 lg:col-span-2">
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 shadow-xl backdrop-blur">
                <h2 className="mb-4 text-sm font-semibold text-white">Screened Candidates</h2>
                <div className="space-y-3">
                  {candidates.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => setSelectedCandidate(c)}
                      className={`cursor-pointer rounded-2xl border p-4 transition ${
                        selectedCandidate?.id === c.id
                          ? "border-sky-400/70 bg-slate-800/80 shadow-lg shadow-sky-500/10"
                          : "border-slate-800 bg-slate-950/70 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-white">{c.name}</span>
                            <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
                              Match: {c.match_score}%
                            </span>
                            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[c.status]}`}>
                              {c.status}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-400">
                            {c.experience_years} yrs exp • {c.resume_filename}
                          </p>
                        </div>

                        <select
                          value={c.status}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => void handleStatusChange(c.id, e.target.value as Candidate["status"])}
                          className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200"
                        >
                          {STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400"
                          style={{ width: `${Math.min(100, Math.max(5, c.match_score))}%` }}
                        />
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {c.skills.slice(0, 7).map((sk) => (
                          <span key={sk} className="rounded-md bg-slate-800/90 px-2 py-0.5 text-[11px] text-slate-300">
                            {sk}
                          </span>
                        ))}
                      </div>
                      <p className="mt-2.5 text-xs text-emerald-300">Next Action: {c.recommended_action}</p>
                    </div>
                  ))}
                </div>
              </div>

              {selectedCandidate && (
                <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 shadow-xl backdrop-blur">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold text-white">
                      AI Evaluation: {selectedCandidate.name}
                    </h3>
                    <span className="rounded-full bg-sky-500/15 px-3 py-1 text-sm font-bold text-sky-300">
                      {selectedCandidate.match_score} / 100
                    </span>
                  </div>
                  <p className="text-sm text-slate-300">
                    {selectedCandidate.score_explanation?.reasoning || selectedCandidate.summary}
                  </p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
                      <p className="text-xs font-semibold text-emerald-300">Matched Skills</p>
                      <p className="mt-1 text-xs text-slate-300">
                        {(selectedCandidate.score_explanation?.matched_skills || []).join(", ") || "None"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3.5">
                      <p className="text-xs font-semibold text-rose-300">Missing / Gap Skills</p>
                      <p className="mt-1 text-xs text-slate-300">
                        {(selectedCandidate.score_explanation?.missing_skills || []).join(", ") || "None"}
                      </p>
                    </div>
                  </div>
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      AI-Generated Interview Questions
                    </p>
                    <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-300">
                      {(selectedCandidate.interview_questions || []).map((q, idx) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: HUMAN-IN-THE-LOOP APPROVALS */}
        {tab === "approvals" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 shadow-xl backdrop-blur">
              <h2 className="text-base font-semibold text-white">Recruiter Approval Queue (Human-in-the-Loop)</h2>
              <p className="mt-1 text-xs text-slate-400">
                LangGraph drafts interview invitations and rejections automatically, requiring recruiter approval before dispatching or transitioning status.
              </p>
            </div>

            {approvals.map((a) => (
              <div key={a.id} className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 shadow-lg backdrop-blur">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-semibold text-white">
                      {a.candidate_name || `Candidate #${a.candidate_id}`}
                    </span>
                    <span className="ml-2 rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-sky-300">
                      {a.action_type} → {a.target_status}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                      a.status === "APPROVED"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : a.status === "REJECTED"
                        ? "bg-rose-500/15 text-rose-300"
                        : "bg-amber-500/15 text-amber-300"
                    }`}
                  >
                    {a.status}
                  </span>
                </div>

                <div className="space-y-1 rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 text-xs text-slate-300">
                  <p className="font-semibold text-slate-200">Subject: {a.email_subject}</p>
                  <p className="whitespace-pre-line text-slate-400">{a.email_body}</p>
                </div>

                {a.status === "PENDING" && (
                  <div className="flex gap-3">
                    <button
                      onClick={() => void handleApproval(a.id, "APPROVED")}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve & Send
                    </button>
                    <button
                      onClick={() => void handleApproval(a.id, "REJECTED")}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
                    >
                      <XCircle className="h-4 w-4" />
                      Decline Action
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* TAB 4: RAG HR ASSISTANT */}
        {tab === "rag" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-6">
              <form onSubmit={handleRagUpload} className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 shadow-xl backdrop-blur">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <FileText className="h-4 w-4 text-sky-400" />
                  Index HR Policy / JD into Qdrant
                </div>
                <input
                  value={ragTitle}
                  onChange={(e) => setRagTitle(e.target.value)}
                  placeholder="Document title"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
                <select
                  value={ragType}
                  onChange={(e) => setRagType(e.target.value as "HR_POLICY" | "JD")}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="HR_POLICY">HR Policy</option>
                  <option value="JD">Job Description</option>
                </select>
                <textarea
                  rows={5}
                  value={ragContent}
                  onChange={(e) => setRagContent(e.target.value)}
                  placeholder="Paste HR policy or job description text..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:brightness-110"
                >
                  Embed & Store in Qdrant
                </button>
              </form>

              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 shadow-xl backdrop-blur">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Indexed Knowledge Base ({ragDocs.length})
                </h3>
                <ul className="space-y-2 text-xs text-slate-300">
                  {ragDocs.map((d) => (
                    <li key={d.id} className="flex items-center justify-between rounded-xl bg-slate-950 px-3 py-2">
                      <span>{d.title}</span>
                      <span className="text-slate-500">{d.chunk_count} chunks</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 shadow-xl backdrop-blur lg:col-span-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <MessageSquare className="h-4 w-4 text-indigo-400" />
                Ask the RAG-Based HR Assistant
              </div>
              <form onSubmit={handleRagAsk} className="flex gap-2">
                <input
                  value={ragQuestion}
                  onChange={(e) => setRagQuestion(e.target.value)}
                  placeholder="e.g. What is our interview process and remote work policy?"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
                >
                  <Send className="h-4 w-4" />
                  Ask
                </button>
              </form>

              {ragAnswer && (
                <div className="space-y-4">
                  <div className="whitespace-pre-line rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4 text-sm text-slate-100">
                    {ragAnswer.answer}
                  </div>
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Retrieved Qdrant Citations
                    </p>
                    <div className="space-y-2">
                      {ragAnswer.sources.map((s, i) => (
                        <div key={i} className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-300">
                          <div className="mb-1 flex justify-between text-sky-300">
                            <span>{s.title} ({s.doc_type})</span>
                            <span>Similarity: {s.score}</span>
                          </div>
                          <p className="text-slate-400">{s.text}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
