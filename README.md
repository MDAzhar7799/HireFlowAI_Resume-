# HireFlow AI – Agentic Recruitment & Talent Intelligence Platform

An end-to-end **AI-powered recruitment automation platform** that automates the hiring pipeline from **PDF resume upload** to **candidate shortlisting, interview question generation, RAG-based HR policy Q&A, and human-in-the-loop recruiter approvals**.

## Live Deployments
- **Frontend (Vercel):** https://azhar-hireflowai.vercel.app
- **Backend API & Swagger Docs (Render):** https://hireflowai-resume.onrender.com/docs

---

## Core Features
1. **User Authentication (`/login`)**
   - Account registration (`POST /api/auth/register`) and verified sign-in (`POST /api/auth/login`) backed by FastAPI + SQLAlchemy (`PBKDF2-SHA256` password hashing + `HMAC` session tokens).
2. **AI Resume Screening**
   - Upload PDF resumes parsed in Python using **PyMuPDF (`fitz`)** (with `pypdf` fallback).
   - Extracts candidate name, email, phone, skills, and years of experience.
   - Compares resumes against Job Descriptions and generates a **0–100 match score** with matched/missing skills and reasoning.
3. **AI Recruitment Agent (LangGraph)**
   - Stateful `StateGraph` workflow (`screen_candidate -> evaluate_shortlist -> generate_interview_plan -> draft_communication`).
   - Recommends shortlisting, generates role-specific interview questions, and suggests next recruitment actions.
4. **RAG-Based HR Assistant (LangChain + Qdrant)**
   - Upload Job Descriptions and HR Policy documents.
   - Chunks documents with **LangChain**, generates embeddings, and stores/retrieves them in **Qdrant Cloud** for citation-backed Q&A via **Google Gemini / OpenAI LLM**.
5. **Human-in-the-Loop Workflow Automation**
   - Tracks candidates across `Applied -> Shortlisted -> Interview -> Selected / Rejected`.
   - Drafts interview invitations and rejection emails automatically, requiring **explicit recruiter approval** in the **Approvals** queue before transitioning status or sending.
6. **Recruitment Analytics Dashboard**
   - Real-time KPIs (Total Candidates, Shortlisted, Pending Approvals, Average Match Score) and **Recharts** visualizations for Pipeline Stages and Skills Distribution.

---

## Technology Stack

| Component | Technology |
| :--- | :--- |
| **LLM** | Google Gemini API (`gemini-2.0-flash`) / OpenAI API (`gpt-4o-mini`) |
| **AI Agents & Workflow** | **LangGraph** (`StateGraph`) + FastAPI `BackgroundTasks` |
| **RAG Framework** | **LangChain** (`langchain`, `langchain-core`, `langchain-text-splitters`) |
| **Vector Database** | **Qdrant** (`qdrant-client`, Qdrant Cloud) |
| **Embeddings** | **Sentence Transformers** (`all-MiniLM-L6-v2` / lightweight fallback) |
| **Resume Parsing** | **PyMuPDF** (`fitz`) + `pypdf` |
| **Backend & REST APIs** | **Python 3.12**, **FastAPI**, **Uvicorn**, **Pydantic** |
| **Database & ORM** | **PostgreSQL** / **SQLite** via **SQLAlchemy** |
| **Frontend & Charts** | **Next.js 15**, **React 19**, **TypeScript**, **Tailwind CSS**, **Recharts**, **Lucide Icons** |
| **Deployment & DevOps** | **Docker**, **Docker Compose**, **Render** (Backend), **Vercel** (Frontend), **Git & GitHub** |

---

## Local Development

### Option 1: Docker Compose (Full Stack with PostgreSQL + Qdrant)
```bash
docker compose --env-file backend/.env up --build
```

### Option 2: Run Backend & Frontend Separately
**Backend (Python 3.10+):**
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

**Frontend (Node.js 20+):**
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000/login` to register an account and sign in.
