# HireFlow AI – Agentic Recruitment & Talent Intelligence Platform
Live website https://azhar-hireflowai.vercel.app/login
Portfolio: https://mdazhar-portfolio1.netlify.app/

# HireFlow AI – Agentic Recruitment & Talent Intelligence Platform

An AI-powered recruitment automation platform that streamlines the hiring lifecycle, from PDF resume screening and candidate matching to interview planning, HR document assistance and recruiter-approved communication.

Built using **Next.js, TypeScript, Python, FastAPI, LangGraph, LangChain, Qdrant and PostgreSQL**.

## Live Demo

| Component | Link |
|---|---|
| Frontend Application | https://azhar-hireflowai.vercel.app |
| Backend API Documentation | https://hireflowai-resume.onrender.com/docs |

## Project Overview

HireFlow AI is an intelligent recruitment platform designed to reduce repetitive HR tasks through Large Language Models (LLMs), Retrieval-Augmented Generation (RAG), AI agents and workflow automation.

The platform enables recruiters to upload resumes, analyze candidate qualifications, compare skills against job requirements, generate interview questions and manage recruitment activities through a centralized dashboard.

It also includes an HR assistant that answers questions using uploaded HR policies and job descriptions, with document-based references.

Human approval is maintained for important recruitment actions, ensuring recruiters remain in control of candidate communication and hiring decisions.

## Key Features

### 1. AI-Powered Resume Screening
- Upload candidate resumes in PDF format.
- Extract candidate details using PyMuPDF with a pypdf fallback.
- Identify candidate names, email addresses, phone numbers, skills and experience.
- Compare candidate profiles against job descriptions.
- Generate match scores from 0–100.
- Display matched skills, missing skills and AI-generated explanations.

### 2. RAG-Based HR Assistant
- Upload HR policies, job descriptions and other relevant documents.
- Split documents into smaller chunks using LangChain.
- Generate embeddings using Sentence Transformers (`all-MiniLM-L6-v2`).
- Store document embeddings in Qdrant.
- Retrieve relevant document content based on user questions.
- Generate context-aware answers using Google Gemini or OpenAI.
- Provide references to retrieved document content.

### 3. AI Recruitment Agent Using LangGraph
Implemented a stateful AI workflow using LangGraph's `StateGraph`.

The recruitment agent follows these stages:

1. `screen_candidate` – Analyze candidate information and skills.
2. `evaluate_shortlist` – Evaluate candidate-job compatibility.
3. `generate_interview_plan` – Generate role-specific interview questions.
4. `draft_communication` – Prepare interview invitations or rejection communication.

The agent recommends recruitment actions while allowing recruiters to review and approve important decisions.

### 4. Human-in-the-Loop Workflow Automation
- Manage candidate recruitment stages.
- Track candidates through:
  - Applied
  - Shortlisted
  - Interview
  - Selected
  - Rejected
- Generate interview invitation and rejection email drafts.
- Maintain a centralized approval queue.
- Require explicit recruiter approval before sending communications or applying corresponding status changes.

### 5. Recruitment Analytics Dashboard
- Monitor total candidates.
- Track shortlisted candidates.
- View pending approvals.
- Monitor average candidate match scores.
- Visualize recruitment pipeline stages.
- Analyze candidate skill distributions using Recharts.

### 6. User Authentication
- User registration and login.
- Password hashing using PBKDF2-SHA256.
- HMAC-based session tokens.
- Backend authentication using FastAPI and SQLAlchemy.

## Application Architecture

```text
                  ┌──────────────────────────┐
                  │     Next.js Frontend     │
                  │ React + TypeScript      │
                  │ Tailwind CSS + Recharts │
                  └────────────┬─────────────┘
                               │
                               ▼
                  ┌──────────────────────────┐
                  │      FastAPI Backend    │
                  │     REST API Services   │
                  └────────────┬─────────────┘
                               │
             ┌─────────────────┼──────────────────┐
             │                 │                  │
             ▼                 ▼                  ▼
      ┌─────────────┐  ┌──────────────┐  ┌────────────────┐
      │ Resume      │  │ LangGraph    │  │ LangChain RAG  │
      │ Processing  │  │ AI Agents    │  │ Pipeline       │
      └─────────────┘  └──────────────┘  └───────┬────────┘
                                                  │
                           ┌──────────────────────┼──────────────┐
                           │                      │              │
                           ▼                      ▼              ▼
                    ┌────────────┐        ┌─────────────┐  ┌───────────┐
                    │ Gemini /   │        │ Qdrant      │  │ Sentence  │
                    │ OpenAI API │        │ Vector DB   │  │Transformers│
                    └────────────┘        └─────────────┘  └───────────┘

                               │
                               ▼
                      ┌─────────────────┐
                      │   PostgreSQL    │
                      │  Application DB │
                      └─────────────────┘
```

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js 15, React 19, TypeScript |
| Styling | Tailwind CSS |
| Charts | Recharts |
| Backend | Python 3.12, FastAPI, Uvicorn |
| API Development | REST APIs, Pydantic |
| AI Agents | LangGraph, StateGraph |
| RAG Framework | LangChain |
| LLM Integration | Google Gemini API, OpenAI API |
| Embeddings | Sentence Transformers |
| Vector Database | Qdrant |
| Resume Parsing | PyMuPDF, pypdf |
| Database | PostgreSQL, SQLite |
| ORM | SQLAlchemy |
| Authentication | PBKDF2-SHA256, HMAC session tokens |
| Deployment | Vercel, Render |
| Containerization | Docker, Docker Compose |
| Version Control | Git, GitHub |

## Project Structure

```text
HireFlowAI/
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── api/
│   │   ├── agents/
│   │   ├── services/
│   │   ├── rag/
│   │   ├── models/
│   │   └── database/
│   │
│   ├── requirements.txt
│   ├── .env.example
│   └── Dockerfile
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── lib/
│   ├── public/
│   ├── package.json
│   └── Dockerfile
│
├── docker-compose.yml
├── .gitignore
└── README.md
```

*The structure above represents the logical project organization; adjust it to match the actual repository files.*

## Installation and Setup

### Prerequisites

Install the following tools:

- Python 3.10 or later
- Node.js 20 or later
- npm
- Git
- Docker Desktop (optional, for containerized setup)

### 1. Clone the Repository

```bash
git clone https://github.com/MDAzhar7799/HireFlowAI.git

cd HireFlowAI
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create a Python virtual environment:

```bash
python -m venv .venv
```

Activate it on Windows:

```cmd
.venv\Scripts\activate
```

Install dependencies:

```bash
python -m pip install --upgrade pip

pip install -r requirements.txt
```

Create your environment file:

```cmd
copy .env.example .env
```

Start the FastAPI server:

```bash
uvicorn app.main:app --reload --port 8000
```

Backend API:

```text
http://127.0.0.1:8000
```

Swagger API Documentation:

```text
http://127.0.0.1:8000/docs
```

### 3. Frontend Setup

Open another terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the Next.js development server:

```bash
npm run dev
```

Open the application:

```text
http://localhost:3000/login
```

Register an account and sign in to access the application.

## Environment Variables

Create a `.env` file inside the backend directory using `.env.example` as a template.

Example configuration:

```env
# LLM Configuration
GEMINI_API_KEY=your_gemini_api_key
OPENAI_API_KEY=your_openai_api_key

# Database Configuration
DATABASE_URL=your_postgresql_connection_url

# Qdrant Configuration
QDRANT_URL=your_qdrant_cluster_url
QDRANT_API_KEY=your_qdrant_api_key
```

Configure only the variables required by your selected providers and application setup.

**Security Notes:**
- Never commit `.env` files or API keys to GitHub.
- Keep API credentials in your deployment platform's environment settings.
- Use `.env.example` to document required variable names without exposing secrets.

## Docker Compose Setup

For a containerized development environment with PostgreSQL and Qdrant:

```bash
docker compose up --build
```

Alternatively, if your environment configuration is stored in `backend/.env`:

```bash
docker compose --env-file backend/.env up --build
```

Local service URLs:

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend | http://localhost:8000 |
| Swagger Docs | http://localhost:8000/docs |
| Qdrant Dashboard | http://localhost:6333/dashboard |

## Fallback and Configuration

The application supports alternative local development configurations:

- SQLite can be used instead of PostgreSQL.
- A local in-memory vector store can be used when Qdrant is unavailable.
- Deterministic scoring can be used when an LLM API key is not configured.
- Google Gemini and OpenAI can be configured as LLM providers.

Availability of these fallback modes depends on the application's configured environment and dependencies.

## Learning Outcomes

Through this project, I gained practical experience in:

- Building full-stack applications using Next.js, React and FastAPI.
- Designing and integrating REST APIs.
- Implementing PDF parsing and structured data extraction.
- Integrating Large Language Models into real-world applications.
- Building RAG pipelines using LangChain and Qdrant.
- Developing stateful AI agents and workflows using LangGraph.
- Implementing human-in-the-loop approval systems.
- Managing relational databases using PostgreSQL and SQLAlchemy.
- Deploying frontend and backend applications using Vercel and Render.
- Managing application code and version control using Git and GitHub.

## Future Enhancements

- AI-powered interview evaluation and feedback.
- Personalized employee learning recommendations.
- Employee onboarding automation.
- Advanced workforce analytics.
- Calendar integration for interview scheduling.
- Role-based access control for recruiters and administrators.
- More advanced recruitment workflow integrations.

## Author

**Md Azhar**

- GitHub: https://github.com/MDAzhar7799
- Portfolio: https://mdazhar-portfolio1.netlify.app/
- LinkedIn: https://linkedin.com/in/mdazhar7/

---

⭐ If you find this project interesting, feel free to explore the repository and its implementation.
