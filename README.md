# 🚀 Career Match AI

**Career Match AI** is a full-stack AI-powered career workspace that helps candidates analyze resumes, match jobs, prepare for interviews, and track applications.

Live Demo: https://career-match-ip2lzje61-nisha784us-projects.vercel.app
## ✨ Features

* 📄 **AI Resume Analyzer** — ATS score, strengths, weaknesses & improvement suggestions
* 🎯 **Job Matcher** — Match your resume with job descriptions and get a compatibility score
* 🤖 **AI Job Recommendations** — Discover relevant opportunities based on your profile
* 💬 **Interview Preparation** — AI-generated interview questions based on your resume and target role
* 📊 **Application Tracker** — Track applications, assessments, interviews, offers & rejections
* 🔐 **Authentication** — Secure email/password authentication with JWT sessions
* ☁️ **Supabase Storage** — Store resumes and application data securely

## 🛠️ Tech Stack

**Frontend:** React, Vite, TypeScript, Tailwind CSS, TanStack React Query, Framer Motion
**Backend:** Node.js, Express, TypeScript
**Database:** Supabase PostgreSQL
**AI:** Google Gemini API
**File Processing:** PDF & DOCX extraction
**Tools:** pnpm, Zod, Orval, esbuild

## 📁 Project Structure

```text
artifacts/
├── ai-resume-job-matcher/   # React + Vite frontend
└── api-server/              # Express backend

lib/                         # API specs, clients & schemas
supabase/                    # Database schema & SQL
```

## ⚙️ Getting Started

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment

Copy `.env.example` to `.env` and add your local credentials.

> ⚠️ Never commit `.env` or expose API keys and secrets.

### 3. Start the backend

```bash
pnpm --filter @workspace/api-server run dev
```

### 4. Start the frontend

```bash
PORT=5173 BASE_PATH=/ pnpm --filter @workspace/ai-resume-job-matcher run dev
```

Then open:

```text
http://localhost:5173
```

## 🔑 Environment Variables

The application uses environment variables for:

* Supabase
* Gemini API
* JWT/Session authentication
* Server configuration

See `.env.example` for the required variable names.

## 🏗️ Build

```bash
pnpm run build
```

## 📸 Screenshots

<table>
	<tr>
		<td><img src="docs/screenshots/Screenshot%20(102).png" alt="Career Match AI dashboard" width="420"></td>
		<td><img src="docs/screenshots/Screenshot%20(103).png" alt="Career Match AI resume analysis" width="420"></td>
	</tr>
	<tr>
		<td><img src="docs/screenshots/Screenshot%20(104).png" alt="Career Match AI job matcher" width="420"></td>
		<td><img src="docs/screenshots/Screenshot%20(105).png" alt="Career Match AI interview preparation" width="420"></td>
	</tr>
</table>

## ❤️ Author:Nisha

