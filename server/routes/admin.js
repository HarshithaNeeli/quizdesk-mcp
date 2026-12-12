import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import Quiz from "../models/Quiz.js";
import Attempt from "../models/Attempt.js";
import { requireAdmin, setLoginCookie, clearLoginCookie, isLoggedIn, safeEqual } from "../middleware/adminAuth.js";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Try again later." },
});

// ---------- Auth ----------
router.post("/login", loginLimiter, (req, res) => {
  const parsed = z.object({ username: z.string(), password: z.string() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter username and password." });
  const { username, password } = parsed.data;
  const okUser = safeEqual(username, process.env.ADMIN_USER || "");
  const okPass = safeEqual(password, process.env.ADMIN_PASS || "");
  if (!process.env.ADMIN_USER || !process.env.ADMIN_PASS || !okUser || !okPass) {
    return res.status(401).json({ error: "Wrong username or password." });
  }
  setLoginCookie(req, res);
  res.json({ ok: true });
});

router.post("/logout", (req, res) => {
  clearLoginCookie(res);
  res.json({ ok: true });
});

router.get("/me", (req, res) => res.json({ loggedIn: isLoggedIn(req) }));

// Everything below needs a login
router.use(requireAdmin);

const base = () => (process.env.PUBLIC_BASE_URL || "http://localhost:3000").replace(/\/$/, "");

function checkId(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ error: "Invalid quiz id" });
  next();
}

// ---------- Quizzes ----------
router.get("/quizzes", async (req, res) => {
  try {
    const quizzes = await Quiz.find().sort({ createdAt: -1 });
    const counts = await Attempt.aggregate([
      { $match: { status: "submitted" } },
      { $group: { _id: "$quizId", n: { $sum: 1 } } },
    ]);
    const map = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
    res.json({
      quizzes: quizzes.map((q) => ({
        id: String(q._id),
        slug: q.slug,
        title: q.title,
        subject: q.subject,
        questionCount: q.questions.length,
        attempts: map[String(q._id)] || 0,
        isPublished: q.isPublished,
        studentLink: `${base()}/q/${q.slug}`,
        createdAt: q.createdAt,
      })),
    });
  } catch (e) {
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/quizzes/:id", checkId, async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ error: "Quiz not found" });
    res.json({ quiz, studentLink: `${base()}/q/${quiz.slug}` });
  } catch (e) {
    res.status(500).json({ error: "Server error" });
  }
});

const questionSchema = z
  .object({
    _id: z.string().optional(), // keep for existing questions so old attempts still match
    text: z.string().trim().min(1).max(2000),
    options: z.array(z.string().trim().min(1).max(500)).min(2).max(6),
    correctIndex: z.number().int().min(0),
    explanation: z.string().max(2000).optional().default(""),
    marks: z.number().min(0).max(100).optional().default(1),
  })
  .refine((q) => q.correctIndex < q.options.length, { message: "correctIndex must point to an option" });

const updateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  subject: z.string().trim().max(100).optional(),
  description: z.string().trim().max(2000).optional(),
  durationMinutes: z.number().int().min(1).max(600).nullable().optional(),
  shuffleQuestions: z.boolean().optional(),
  shuffleOptions: z.boolean().optional(),
  isPublished: z.boolean().optional(),
  allowRetake: z.boolean().optional(),
  requireRollNo: z.boolean().optional(),
  showAnswers: z.boolean().optional(),
  questions: z.array(questionSchema).max(300).optional(),
});

router.put("/quizzes/:id", checkId, async (req, res) => {
  try {
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return res.status(400).json({ error: `${first.path.join(".")}: ${first.message}` });
    }
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ error: "Quiz not found" });

    const { questions, ...settings } = parsed.data;
    if (settings.isPublished && (questions ?? quiz.questions).length === 0) {
      return res.status(400).json({ error: "Add at least one question before publishing." });
    }
    Object.assign(quiz, settings);
    if (questions) {
      quiz.questions = questions.map((q) => {
        const { _id, ...rest } = q;
        return _id && mongoose.Types.ObjectId.isValid(_id) ? { _id, ...rest } : rest;
      });
    }
    await quiz.save();
    res.json({ ok: true, quiz });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/quizzes/:id", checkId, async (req, res) => {
  try {
    const quiz = await Quiz.findByIdAndDelete(req.params.id);
    if (!quiz) return res.status(404).json({ error: "Quiz not found" });
    await Attempt.deleteMany({ quizId: quiz._id });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: "Server error" });
  }
});

// ---------- Results ----------
async function buildResults(quizId) {
  const quiz = await Quiz.findById(quizId);
  if (!quiz) return null;
  const attempts = await Attempt.find({ quizId, status: "submitted" }).sort({ score: -1, timeTakenSeconds: 1 });
  const pcts = attempts.map((a) => a.percentage);
  const stats = {
    attempts: attempts.length,
    average: pcts.length ? Math.round((pcts.reduce((s, x) => s + x, 0) / pcts.length) * 10) / 10 : 0,
    highest: pcts.length ? Math.max(...pcts) : 0,
    lowest: pcts.length ? Math.min(...pcts) : 0,
  };
  const questionStats = quiz.questions.map((q, i) => {
    let correct = 0;
    for (const a of attempts) {
      const ans = a.answers.find((x) => String(x.questionId) === String(q._id));
      if (ans && ans.selectedIndex === q.correctIndex) correct++;
    }
    return {
      number: i + 1,
      text: q.text,
      correct,
      accuracy: attempts.length ? Math.round((correct / attempts.length) * 100) : 0,
    };
  });
  return { quiz, attempts, stats, questionStats };
}

router.get("/quizzes/:id/results", checkId, async (req, res) => {
  try {
    const data = await buildResults(req.params.id);
    if (!data) return res.status(404).json({ error: "Quiz not found" });
    res.json({
      title: data.quiz.title,
      stats: data.stats,
      questionStats: data.questionStats,
      attempts: data.attempts.map((a) => ({
        id: String(a._id),
        studentName: a.studentName,
        rollNo: a.rollNo,
        score: a.score,
        total: a.total,
        percentage: a.percentage,
        timeTakenSeconds: a.timeTakenSeconds,
        late: a.late,
        submittedAt: a.submittedAt,
      })),
    });
  } catch (e) {
    res.status(500).json({ error: "Server error" });
  }
});

// CSV cells starting with = + - @ could run as formulas in Excel, so prefix them
const cell = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

router.get("/quizzes/:id/export.csv", checkId, async (req, res) => {
  try {
    const data = await buildResults(req.params.id);
    if (!data) return res.status(404).json({ error: "Quiz not found" });
    const rows = [["Name", "Roll No", "Score", "Total", "Percentage", "Time (sec)", "Late", "Submitted At"]];
    for (const a of data.attempts) {
      rows.push([a.studentName, a.rollNo, a.score, a.total, a.percentage, a.timeTakenSeconds, a.late ? "yes" : "no", a.submittedAt?.toISOString()]);
    }
    const csv = rows.map((r) => r.map(cell).join(",")).join("\r\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="results-${data.quiz.slug}.csv"`);
    res.send(csv);
  } catch (e) {
    res.status(500).json({ error: "Server error" });
  }
});

// Delete one attempt (e.g. so a student can retry)
router.delete("/attempts/:attemptId", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.attemptId)) return res.status(400).json({ error: "Invalid id" });
    await Attempt.findByIdAndDelete(req.params.attemptId);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: "Server error" });
  }
});

export default router;