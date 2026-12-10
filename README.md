# HireFlow AI – Agentic Recruitment & Talent Intelligence Platform
Live website https://azhar-hireflowai.vercel.app/login

An end-to-end AI recruitment automation platform built with **Next.js + TypeScript + Recharts**, **FastAPI + Python 3**, **LangGraph**, **LangChain**, **Qdrant**, **Sentence Transformers**, **PyMuPDF**, and **PostgreSQL**.

## Features
1. **AI Resume Screening**: Upload PDF resumes (parsed via PyMuPDF), extract candidate details/skills/experience, compare against Job Descriptions, and generate match scores (0–100) with explanations.
2. **RAG-Based HR Assistant**: Upload Job Descriptions & HR Policy documents, chunk with LangChain, embed with Sentence Transformers (`all-MiniLM-L6-v2`), store in **Qdrant**, and answer HR queries with citations.
3. **AI Recruitment Agent (LangGraph)**: Stateful `StateGraph` pipeline (`screen_candidate -> evaluate_shortlist -> generate_interview_plan -> draft_communication`) that recommends shortlisting, generates interview questions, and suggests next actions.
4. **Human-in-the-Loop Workflow Automation**: Tracks candidates across `Applied -> Shortlisted -> Interview -> Selected / Rejected` and requires explicit recruiter approval in the **Approvals** queue before sending interview invitations or rejections.
5. **Recruitment Dashboard**: Live pipeline analytics and skills distribution charts via **Recharts**.

## Quick Start (Docker Compose)
```bash
# Optional: set GEMINI_API_KEY or OPENAI_API_KEY in your shell or .env
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API & Swagger Docs: `http://localhost:8000/docs`
- Qdrant Dashboard: `http://localhost:6333/dashboard`

## Local Development (Without Docker)
### 1. Backend (Python 3.10+)
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```
*(Falls back gracefully to local SQLite + in-memory vector store if PostgreSQL/Qdrant aren't running, and uses deterministic scoring if no LLM API key is set.)*

### 2. Frontend (Node.js 20+)
```bash
cd frontend
npm install
npm run dev
```
