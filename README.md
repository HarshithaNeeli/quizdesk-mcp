# QuizDesk

**Claude writes it. QuizDesk runs it.**

QuizDesk is a quiz and exam portal that runs on the teacher's own Claude plan. A teacher asks Claude to write a quiz, Claude sends it to QuizDesk through an MCP connector, and QuizDesk hosts it on a public link, auto-scores student answers, and stores the results.

**There is no AI inside this app.** It has no AI SDKs, no AI API keys, and makes no AI calls. Claude does all the thinking and writing on the teacher's own plan, so the app's only costs are hosting and the database.

- Live app: `<https://your-app.onrender.com>`
- MCP connector URL: `https://<your-app>.onrender.com/mcp/<MCP_SECRET>` (shared privately with reviewers)

## The problem

Teachers set tests almost every day, and writing 50 to 100 good questions by hand takes hours. Claude can write the questions in seconds, but a chat can't host a public test, accept answers from 200 students, hide the answer key, enforce a timer, score the answers, or keep results after the chat ends. Google Forms can host a test, but the teacher has to write every question. QuizDesk gives both: instant question writing from Claude and a real exam platform.

## How it works

1. **Teacher asks Claude:** "Create a 20-question MCQ quiz on photosynthesis for class 8, 30-minute timer, shuffled, then publish it."
2. **Claude calls the MCP tools** (`create_quiz`, `add_questions`, `publish_quiz`) and gets back a student link.
3. **Teacher shares the link or code** with students (WhatsApp, class group).
4. **Students open the link** (or enter the code on the home page), type their name, and take the quiz.
5. **The server scores the answers** by comparing them with the stored key. The answer key never reaches the student's browser.
6. **Teacher reviews results** in the admin dashboard, edits any question, exports a CSV, or asks Claude "How did my class do and what should I reteach?" (`get_results`).

## Features

**Teacher**
- Create quizzes from Claude through MCP, with drafts and publish/close control
- Admin login, dashboard with copy-link and quiz code
- Quiz editor: edit settings, questions, options, correct answer, explanation and marks; add, delete and reorder questions
- Results page: average, highest and lowest score, searchable and sortable attempts table, per-question accuracy, CSV export, delete an attempt to allow a retake

**Student**
- Join with a quiz code or a pasted link, no signup
- Mobile-friendly question list with a progress bar
- Countdown timer with auto-submit
- Instant score and, if the teacher allows, correct answers with explanations

**Quiz rules**
- Optional time limit, enforced on the server (with a small grace period)
- Shuffle questions and options per student
- One attempt per student unless retakes are allowed
- Optional roll number requirement

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, react-router-dom, plain CSS |
| Backend | Node.js 20, Express |
| Database | MongoDB Atlas (free tier) with Mongoose |
| Validation | zod |
| Claude integration | `@modelcontextprotocol/sdk`, Streamable HTTP, stateless mode |
| Security | helmet, express-rate-limit, signed cookie admin session |
| Hosting | Render (free web service), one deployed service |

## MCP tools

| Tool | What it does |
|---|---|
| `create_quiz` | Creates a draft quiz and returns its id, student link and admin link |
| `add_questions` | Appends questions in chunks of 25 to 50, with per-question error messages |
| `list_quizzes` | Lists quizzes with question count, attempts, status and link |
| `get_results` | Returns every attempt plus average, highest, lowest and the 3 most-missed questions |
| `publish_quiz` | Opens or closes a quiz for students |

The MCP endpoint is `POST /mcp/<MCP_SECRET>`. It is stateless (a new server and transport per request), which avoids session problems on free hosting.

## Project structure

```
quizdesk-mcp/
├── server/
│   ├── index.js            # Express app, routes, static serving
│   ├── config/db.js        # MongoDB connection
│   ├── models/             # Quiz, Attempt
│   ├── routes/             # student.js, admin.js, mcp.js
│   ├── mcp/                # MCP server, tools, schemas
│   ├── middleware/         # admin auth
│   └── utils/              # slug, shuffle, name normalizing
└── client/
    └── src/
        ├── pages/student/  # student quiz page
        ├── pages/admin/    # login, dashboard, editor, results
        ├── components/     # join-by-code box
        └── styles/         # shared theme
```

## Security

- The answer key is never sent to the browser. Scoring happens only on the server.
- Quiz links use short random slugs that cannot be guessed. There is no public quiz list.
- `/mcp` is protected by a long secret in the URL, and checked in constant time.
- Admin sign-in uses an HttpOnly signed cookie, with login rate limiting.
- All input is validated with zod, the submit endpoint is rate limited, and React escapes user text.
- CSV export guards against spreadsheet formula injection.
- All secrets live in environment variables and are never committed.

## Run locally

Requires Node 20 or newer and a free MongoDB Atlas cluster.

```bash
git clone https://github.com/HarshithaNeeli/quizdesk-mcp.git
cd quizdesk-mcp
npm install
npm install --prefix client
cp .env.example .env     # then fill in the values
npm run dev              # backend on http://localhost:3000
npm run dev:client       # frontend on http://localhost:5173 (second terminal)
```

For a production-style check: `npm run build && npm start`, then open `http://localhost:3000`.

## Environment variables

| Name | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string, including the database name |
| `ADMIN_USER` | Teacher/admin username |
| `ADMIN_PASS` | Teacher/admin password |
| `MCP_SECRET` | Long random secret (16+ characters) used in the MCP URL |
| `PUBLIC_BASE_URL` | Public app URL used to build student links |
| `PORT` | Server port (Render sets this automatically) |

## Deploy to Render

1. Push the repo to GitHub.
2. Create a Render **Web Service** from the repo.
3. Build command: `npm install && npm run build`. Start command: `npm start`.
4. Add the environment variables above (set `NODE_VERSION=20`).
5. Open `/health` to confirm `"db":"connected"`.

The free tier sleeps after about 15 minutes idle, so the first request can take up to a minute.

## Connect to Claude

1. In claude.ai, go to **Settings → Connectors → Add custom connector**.
2. Name: `QuizDesk`. URL: `https://<your-app>.onrender.com/mcp/<MCP_SECRET>`. Leave authentication empty.
3. Start a new chat, enable the connector, and ask: *"Create a 10-question MCQ quiz on photosynthesis for class 8, then publish it."*
4. Claude returns a student link. Open it to take the quiz, then manage everything at `/admin`.

## Business model

- **Cost per teacher:** close to zero, because the teacher's own Claude plan pays for the AI. We pay only for hosting and the database.
- **Pricing idea:** free for 1 quiz a month, Rs 299 a month per teacher, Rs 1,999 a month per coaching institute.
- **Roadmap:** teacher availability slots for student doubts, a question bank, deeper analytics, parent reports, and multi-teacher accounts.

## Author

Built by Harshitha as a Product & Tech assignment: a business that runs on Claude, with no AI inside it.