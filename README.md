# AI Chat — Full-Stack AI Chatbot Web Application

A modern, responsive AI chatbot web application inspired by ChatGPT, built with **React + Vite**, **Firebase Authentication & Firestore**, **Groq API**, and **Vercel Serverless Functions**.

---

## Features

- **Modern ChatGPT-Inspired UI**: Dark theme by default with a persistent Dark/Light mode toggle, smooth transitions, responsive desktop/tablet/mobile drawer layout, welcome screen with suggested prompts, and auto-scrolling message viewport.
- **Rich Markdown & Code Blocks**: Renders GitHub-Flavored Markdown (tables, lists, blockquotes, links) and syntax-highlighted fenced code blocks with one-click copy buttons.
- **Firebase Email/Password Authentication**: Dedicated Login and Signup pages with client-side validation, friendly error messages, persistent sessions, protected routes, and secure logout.
- **Persistent Firestore Chat History**: Conversations and messages stored per authenticated user (`users/{uid}/conversations/{conversationId}/messages`), sorted by most recently updated, auto-titled from the first user prompt, reopenable, and deletable.
- **Secure Backend Proxy (`/api/chat`)**: Vercel serverless endpoint using the official `groq-sdk` and `firebase-admin`. Verifies Firebase ID tokens before calling Groq, rejects unauthenticated requests with `HTTP 401`, validates payloads, caps conversation context to the latest 20 messages, and never exposes `GROQ_API_KEY` or admin credentials to the browser.

---

## Tech Stack

- **Frontend**: React 18, Vite 6, React Router 7, Lucide React, CSS Variables
- **Markdown**: `react-markdown`, `remark-gfm`, `rehype-highlight`, `highlight.js`
- **Authentication & Database**: Firebase Authentication (Email/Password), Cloud Firestore
- **AI & Serverless Backend**: Groq SDK (`groq-sdk`), Firebase Admin SDK (`firebase-admin`), Vercel Serverless Functions
- **Testing & Quality**: Vitest, React Testing Library, ESLint

---

## Project Structure

```text
├── api/
│   ├── _lib/
│   │   ├── firebaseAdmin.js   # Firebase Admin initialization & ID token verification
│   │   └── validation.js      # Bearer extraction & chat payload validation
│   └── chat.js                # Vercel serverless endpoint (POST /api/chat)
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── AppLogo.jsx
│   │   ├── ChatArea.jsx
│   │   ├── ChatInput.jsx
│   │   ├── MarkdownRenderer.jsx
│   │   ├── MessageBubble.jsx
│   │   ├── ProtectedRoute.jsx
│   │   ├── PublicOnlyRoute.jsx
│   │   ├── Sidebar.jsx
│   │   ├── Toast.jsx
│   │   └── WelcomeScreen.jsx
│   ├── context/
│   │   ├── AuthContext.jsx
│   │   └── ThemeContext.jsx
│   ├── firebase/
│   │   └── config.js
│   ├── pages/
│   │   ├── ChatPage.jsx
│   │   ├── LoginPage.jsx
│   │   └── SignupPage.jsx
│   ├── services/
│   │   ├── chatApi.js
│   │   └── firestoreService.js
│   ├── styles/
│   │   ├── auth.css
│   │   ├── chat.css
│   │   ├── global.css
│   │   └── variables.css
│   ├── utils/
│   │   ├── errorMessages.js
│   │   ├── formatters.js
│   │   └── validation.js
│   ├── App.jsx
│   └── main.jsx
├── tests/
│   ├── apiChat.test.js
│   ├── appFlows.test.jsx
│   ├── setup.js
│   └── utils.test.js
├── .env.example
├── .gitignore
├── eslint.config.js
├── firestore.rules
├── index.html
├── package.json
├── vercel.json
└── vite.config.js
```

---

## Prerequisites

- **Node.js** `>= 20.0.0` and **npm**
- A **Firebase** project (Authentication + Cloud Firestore enabled)
- A **Groq** account and API key ([console.groq.com](https://console.groq.com))
- A **Vercel** account for deployment (optional for local dev)

---

## Installation

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/NimalKG/ai-chatbot-web-app.git
   cd ai-chatbot-web-app
   npm install
   ```

2. Create your local environment file from `.env.example`:

   ```bash
   cp .env.example .env
   ```

3. Fill in all required variables in `.env` (see configuration sections below). **Never commit `.env` to Git.**

---

## Firebase Configuration

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create (or select) a project.
2. **Enable Email/Password Authentication**:
   - Navigate to **Build → Authentication → Sign-in method**.
   - Enable **Email/Password** and save.
3. **Create Cloud Firestore Database**:
   - Navigate to **Build → Firestore Database → Create database**.
   - Choose your region and start in production mode.
4. **Deploy Firestore Security Rules**:
   - Copy the contents of [`firestore.rules`](./firestore.rules) into **Firestore Database → Rules** and click **Publish** (or deploy via `firebase deploy --only firestore:rules`).
   - These rules enforce that authenticated users can only read and write their own `users/{userId}` profile, `conversations`, and `messages`.
5. **Web App Config (`VITE_FIREBASE_*`)**:
   - Go to **Project Settings → General → Your apps → Web app (`</>`)**.
   - Copy `apiKey`, `authDomain`, `projectId`, and `appId` into `.env`:
     - `VITE_FIREBASE_API_KEY`
     - `VITE_FIREBASE_AUTH_DOMAIN`
     - `VITE_FIREBASE_PROJECT_ID`
     - `VITE_FIREBASE_APP_ID`
6. **Firebase Admin Service Account (`FIREBASE_SERVICE_ACCOUNT`)**:
   - Go to **Project Settings → Service Accounts → Generate new private key**.
   - Minify the downloaded JSON into a single line (keeping `\n` escaped inside `private_key`) and assign it to `FIREBASE_SERVICE_ACCOUNT` in `.env` and Vercel.
   - **Security note**: Never prefix `FIREBASE_SERVICE_ACCOUNT` with `VITE_` and never commit the JSON file.

---

## Groq API Configuration

1. Sign in to [Groq Console](https://console.groq.com/keys) and create an API key.
2. Set the server-side environment variables in `.env`:

   ```env
   GROQ_API_KEY=gsk_your_actual_groq_api_key
   GROQ_MODEL=openai/gpt-oss-120b
   ```

   You can change `GROQ_MODEL` to any currently supported Groq chat model (such as `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, or `qwen/qwen3.8-27b`) without modifying application code.

---

## Required Environment Variables

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `VITE_FIREBASE_API_KEY` | Frontend (Vite) | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Frontend (Vite) | Firebase Auth domain (`<project>.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | Frontend (Vite) | Firebase project ID |
| `VITE_FIREBASE_APP_ID` | Frontend (Vite) | Firebase Web App ID |
| `GROQ_API_KEY` | Backend Only | Secret Groq API key |
| `GROQ_MODEL` | Backend Only | Groq chat completion model identifier (e.g., `openai/gpt-oss-120b`) |
| `FIREBASE_SERVICE_ACCOUNT` | Backend Only | Single-line Firebase Admin SDK service account JSON |

---

## Local Development

Start the Vite development server (which also mounts `/api/chat` locally via `vite.config.js` using `api/chat.js`):

```bash
npm run dev
```

Other helpful commands:

```bash
# Run automated unit and integration tests
npm test

# Run ESLint
npm run lint

# Create production build
npm run build

# Preview production build locally
npm run preview
```

---

## Vercel Deployment

1. Push your code to a GitHub repository (make sure `.env` is ignored and never committed).
2. Import the repository in [Vercel](https://vercel.com/new).
3. Vercel automatically detects Vite (`buildCommand: npm run build`, `outputDirectory: dist`) and deploys `api/chat.js` as a Serverless Function at `/api/chat`. [`vercel.json`](./vercel.json) handles client-side SPA routing while preserving `/api/*`.
4. In **Vercel Project Settings → Environment Variables**, add all 7 variables from `.env.example` for Production (and Preview/Development as needed):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
   - `GROQ_API_KEY`
   - `GROQ_MODEL`
   - `FIREBASE_SERVICE_ACCOUNT`
5. Trigger a deployment. Also ensure your Vercel production domain (e.g., `your-app.vercel.app`) is listed under **Firebase Console → Authentication → Settings → Authorized domains**.
