import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { connectDb, getDbStatus } from './config/db.js';
import mcpRouter from "./routes/mcp.js";
import studentRouter from "./routes/student.js";
import adminRouter from "./routes/admin.js";


const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, '..', 'client', 'dist');
const indexHtml = path.join(distDir, 'index.html');

const app = express();
app.set('trust proxy', 1);

// Vite production HTML may use inline styles/scripts
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
      },
    },
  })
);
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use("/mcp", mcpRouter);
app.use("/api/quizzes", studentRouter);
app.use("/api/admin", adminRouter);


app.get('/health', (_req, res) => {
  res.json({ ok: true, db: getDbStatus() });
});

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
}

// SPA fallback: all GET routes except /api and /mcp
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (req.path.startsWith('/api') || req.path.startsWith('/mcp')) return next();
  if (fs.existsSync(indexHtml)) {
    return res.sendFile(indexHtml);
  }
  res.status(200).type('text/plain').send('Client not built yet');
});

const port = process.env.PORT || 3000;

await connectDb();

app.listen(port, () => {
  console.log(`QuizDesk listening on port ${port}`);
});
