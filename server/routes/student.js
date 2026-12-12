import { Router } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import Quiz from "../models/Quiz.js";
import Attempt from "../models/Attempt.js";
import { makeStudentKey } from "../utils/normalize.js";
import { shuffle } from "../utils/shuffle.js";

const router = Router();

const GRACE_SECONDS = 30; // small allowance for network delay

const submitLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please wait a minute." },
});

// Public info about a quiz (NO questions, NO answers)
router.get("/:slug", async (req, res) => {
  try {
    const quiz = await Quiz.findOne({ slug: req.params.slug });
    if (!quiz) return res.status(404).json({ error: "Quiz not found" });
    if (!quiz.isPublished) return res.status(403).json({ error: "This quiz is not open right now." });
    res.json({
      title: quiz.title,
      subject: quiz.subject,
      description: quiz.description,
      questionCount: quiz.questions.length,
      durationMinutes: quiz.durationMinutes,
      requireRollNo: quiz.requireRollNo,
    });
  } catch (e) {
    res.status(500).json({ error: "Server error" });
  }
});

const startSchema = z.object({
  studentName: z.string().trim().min(1).max(100),
  rollNo: z.string().trim().max(50).optional().default(""),
});

// Start an attempt: records startedAt on the server and returns the questions WITHOUT correctIndex
router.post("/:slug/start", submitLimiter, async (req, res) => {
  try {
    const parsed = startSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Please enter your name." });
    const { studentName, rollNo } = parsed.data;

    const quiz = await Quiz.findOne({ slug: req.params.slug });
    if (!quiz) return res.status(404).json({ error: "Quiz not found" });
    if (!quiz.isPublished) return res.status(403).json({ error: "This quiz is not open right now." });
    if (quiz.requireRollNo && !rollNo) return res.status(400).json({ error: "Roll number is required." });

    const studentKey = makeStudentKey(studentName, rollNo);
    const existing = await Attempt.find({ quizId: quiz._id, studentKey }).sort({ attemptNo: -1 });

    let attempt;
    const open = existing.find((a) => a.status === "in_progress");
    if (open) {
      attempt = open; // student refreshed the page: resume the same attempt
    } else {
      if (existing.length > 0 && !quiz.allowRetake) {
        return res.status(409).json({ error: "You have already taken this quiz." });
      }
      attempt = await Attempt.create({
        quizId: quiz._id,
        studentName,
        rollNo,
        studentKey,
        attemptNo: existing.length + 1,
        total: quiz.questions.reduce((s, q) => s + q.marks, 0),
      });
    }

    // Build questions for the browser: no correctIndex, no explanation
    let questions = quiz.questions.map((q) => ({
      id: String(q._id),
      text: q.text,
      marks: q.marks,
      // optionIndex is the ORIGINAL index; the server uses it for scoring
      options: q.options.map((text, optionIndex) => ({ text, optionIndex })),
    }));
    if (quiz.shuffleOptions) questions = questions.map((q) => ({ ...q, options: shuffle(q.options) }));
    if (quiz.shuffleQuestions) questions = shuffle(questions);

    // Remaining time is based on the server's startedAt
    let secondsLeft = null;
    if (quiz.durationMinutes) {
      const elapsed = (Date.now() - attempt.startedAt.getTime()) / 1000;
      secondsLeft = Math.max(0, Math.round(quiz.durationMinutes * 60 - elapsed));
    }

    res.json({ attemptId: String(attempt._id), title: quiz.title, questions, secondsLeft });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: "You have already taken this quiz." });
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

const submitSchema = z.object({
  attemptId: z.string().min(1),
  answers: z
    .array(z.object({ questionId: z.string(), selectedIndex: z.number().int().min(0).nullable() }))
    .max(500),
});

// Submit: score on the server by comparing to the stored key
router.post("/:slug/submit", submitLimiter, async (req, res) => {
  try {
    const parsed = submitSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid submission." });

    const quiz = await Quiz.findOne({ slug: req.params.slug });
    if (!quiz) return res.status(404).json({ error: "Quiz not found" });

    const attempt = await Attempt.findOne({ _id: parsed.data.attemptId, quizId: quiz._id });
    if (!attempt) return res.status(404).json({ error: "Attempt not found" });

    // Prevent double submission
    if (attempt.status === "submitted") return res.status(409).json({ error: "Already submitted." });

    const now = new Date();
    const timeTaken = Math.round((now - attempt.startedAt) / 1000);
    const late = !!quiz.durationMinutes && timeTaken > quiz.durationMinutes * 60 + GRACE_SECONDS;

    // Score: map answers by questionId, compare with stored correctIndex
    const given = new Map(parsed.data.answers.map((a) => [a.questionId, a.selectedIndex]));
    let score = 0;
    let total = 0;
    const answers = [];
    const review = [];
    for (const q of quiz.questions) {
      const selected = given.has(String(q._id)) ? given.get(String(q._id)) : null;
      const valid = selected !== null && selected < q.options.length;
      const correct = valid && selected === q.correctIndex;
      total += q.marks;
      if (correct && !late) score += q.marks; // late submissions are flagged and score 0
      answers.push({ questionId: q._id, selectedIndex: valid ? selected : null });
      review.push({
        questionId: String(q._id),
        text: q.text,
        selectedText: valid ? q.options[selected] : null,
        correctText: q.options[q.correctIndex],
        correct,
        explanation: q.explanation,
      });
    }

    attempt.answers = answers;
    attempt.score = score;
    attempt.total = total;
    attempt.percentage = total ? Math.round((score / total) * 1000) / 10 : 0;
    attempt.status = "submitted";
    attempt.late = late;
    attempt.submittedAt = now;
    attempt.timeTakenSeconds = timeTaken;
    await attempt.save();

    res.json({
      score: attempt.score,
      total: attempt.total,
      percentage: attempt.percentage,
      late,
      // Correct answers are shown only after submitting, and only if the teacher allows it
      review: quiz.showAnswers && !late ? review : null,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;