import { z } from "zod";
import mongoose from "mongoose";
import Quiz from "../models/Quiz.js";
import Attempt from "../models/Attempt.js";
import { questionInput, validateQuestions } from "./schemas.js";

const base = () => (process.env.PUBLIC_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const studentLink = (quiz) => `${base()}/q/${quiz.slug}`;
const adminLink = (quiz) => `${base()}/admin/quiz/${quiz._id}`;

// Every tool returns concise JSON text
const ok = (data) => ({ content: [{ type: "text", text: JSON.stringify(data) }] });
const fail = (message) => ({ isError: true, content: [{ type: "text", text: JSON.stringify({ error: message }) }] });

const idSchema = z.string().describe("The quiz id returned by create_quiz or list_quizzes");
const validId = (id) => mongoose.Types.ObjectId.isValid(id);

export function registerTools(server) {
  // 1. create_quiz
  server.registerTool(
    "create_quiz",
    {
      title: "Create a quiz",
      description:
        "Creates a new quiz as an UNPUBLISHED DRAFT and returns its id, the public student link and the admin edit link. " +
        "Use this first. For quizzes with more than 25 questions, include only the first 25 questions here and send the rest with add_questions in chunks of 25 to 50. " +
        "Students cannot see the quiz until publish_quiz is called with published=true.",
      inputSchema: {
        title: z.string().min(1).max(200).describe("Quiz title, e.g. 'Photosynthesis - Class 8'"),
        subject: z.string().max(100).optional().describe("Subject, e.g. 'Biology'"),
        description: z.string().max(2000).optional().describe("Short instructions or description for students"),
        durationMinutes: z.number().int().min(1).max(600).optional().describe("Time limit in minutes. Omit for no timer"),
        shuffleQuestions: z.boolean().optional().describe("Shuffle question order for each student"),
        shuffleOptions: z.boolean().optional().describe("Shuffle option order for each student"),
        questions: z.array(questionInput).max(50).optional().describe("First batch of questions (max 50)"),
      },
    },
    async (args) => {
      try {
        const { valid, errors } = validateQuestions(args.questions || []);
        const quiz = await Quiz.create({
          title: args.title,
          subject: args.subject || "",
          description: args.description || "",
          durationMinutes: args.durationMinutes ?? null,
          shuffleQuestions: args.shuffleQuestions ?? false,
          shuffleOptions: args.shuffleOptions ?? false,
          questions: valid,
        });
        return ok({
          quizId: String(quiz._id),
          slug: quiz.slug,
          published: quiz.isPublished,
          questionsAdded: valid.length,
          questionErrors: errors,
          studentLink: studentLink(quiz),
          adminLink: adminLink(quiz),
          note: "Quiz is a draft. Call publish_quiz to open it for students.",
        });
      } catch (e) {
        return fail(e.message);
      }
    }
  );

  // 2. add_questions
  server.registerTool(
    "add_questions",
    {
      title: "Add questions to a quiz",
      description:
        "Appends questions to an existing quiz. Send large tests in chunks of 25 to 50 questions per call. " +
        "Invalid questions are skipped and reported with their number; valid ones are still saved.",
      inputSchema: {
        quizId: idSchema,
        questions: z.array(questionInput).min(1).max(50).describe("Questions to append (max 50 per call)"),
      },
    },
    async ({ quizId, questions }) => {
      try {
        if (!validId(quizId)) return fail("Invalid quizId");
        const quiz = await Quiz.findById(quizId);
        if (!quiz) return fail("Quiz not found");
        const { valid, errors } = validateQuestions(questions, quiz.questions.length + 1);
        quiz.questions.push(...valid);
        await quiz.save();
        return ok({ added: valid.length, skipped: errors.length, errors, totalQuestions: quiz.questions.length });
      } catch (e) {
        return fail(e.message);
      }
    }
  );

  // 3. list_quizzes
  server.registerTool(
    "list_quizzes",
    {
      title: "List quizzes",
      description: "Lists all quizzes with id, title, subject, question count, attempt count, published status and student link.",
      inputSchema: {},
    },
    async () => {
      try {
        const quizzes = await Quiz.find().sort({ createdAt: -1 }).limit(100);
        const counts = await Attempt.aggregate([
          { $match: { status: "submitted" } },
          { $group: { _id: "$quizId", n: { $sum: 1 } } },
        ]);
        const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
        return ok({
          quizzes: quizzes.map((q) => ({
            quizId: String(q._id),
            title: q.title,
            subject: q.subject,
            questions: q.questions.length,
            attempts: countMap[String(q._id)] || 0,
            published: q.isPublished,
            studentLink: studentLink(q),
          })),
        });
      } catch (e) {
        return fail(e.message);
      }
    }
  );

  // 4. get_results
  server.registerTool(
    "get_results",
    {
      title: "Get quiz results",
      description:
        "Returns every submitted attempt (name, score, percentage, time taken) plus summary stats: attempts, average, highest, lowest, " +
        "and the 3 most-missed questions. Use this when the teacher asks how the class did or what to reteach.",
      inputSchema: { quizId: idSchema },
    },
    async ({ quizId }) => {
      try {
        if (!validId(quizId)) return fail("Invalid quizId");
        const quiz = await Quiz.findById(quizId);
        if (!quiz) return fail("Quiz not found");
        const attempts = await Attempt.find({ quizId, status: "submitted" }).sort({ score: -1 });

        const pcts = attempts.map((a) => a.percentage);
        const summary = {
          attempts: attempts.length,
          average: pcts.length ? Math.round((pcts.reduce((s, x) => s + x, 0) / pcts.length) * 10) / 10 : 0,
          highest: pcts.length ? Math.max(...pcts) : 0,
          lowest: pcts.length ? Math.min(...pcts) : 0,
        };

        // Count wrong answers per question
        const wrong = {};
        for (const a of attempts) {
          for (const q of quiz.questions) {
            const ans = a.answers.find((x) => String(x.questionId) === String(q._id));
            if (!ans || ans.selectedIndex !== q.correctIndex) wrong[q._id] = (wrong[q._id] || 0) + 1;
          }
        }
        const mostMissed = quiz.questions
          .map((q, i) => ({ number: i + 1, text: q.text, wrongCount: wrong[q._id] || 0 }))
          .filter((x) => x.wrongCount > 0)
          .sort((a, b) => b.wrongCount - a.wrongCount)
          .slice(0, 3)
          .map((x) => ({ ...x, percentWrong: Math.round((x.wrongCount / attempts.length) * 100) }));

        return ok({
          quiz: quiz.title,
          summary,
          mostMissedQuestions: mostMissed,
          attempts: attempts.map((a) => ({
            name: a.studentName,
            rollNo: a.rollNo,
            score: a.score,
            total: a.total,
            percentage: a.percentage,
            timeTakenSeconds: a.timeTakenSeconds,
            late: a.late,
          })),
        });
      } catch (e) {
        return fail(e.message);
      }
    }
  );

  // 5. publish_quiz
  server.registerTool(
    "publish_quiz",
    {
      title: "Publish or close a quiz",
      description:
        "Opens a quiz for students (published=true) or closes it (published=false). " +
        "Call this after all questions are added. Returns the student link.",
      inputSchema: {
        quizId: idSchema,
        published: z.boolean().describe("true to open the quiz for students, false to close it"),
      },
    },
    async ({ quizId, published }) => {
      try {
        if (!validId(quizId)) return fail("Invalid quizId");
        const quiz = await Quiz.findById(quizId);
        if (!quiz) return fail("Quiz not found");
        if (published && quiz.questions.length === 0) return fail("Add at least one question before publishing");
        quiz.isPublished = published;
        await quiz.save();
        return ok({ quizId: String(quiz._id), published: quiz.isPublished, questions: quiz.questions.length, studentLink: studentLink(quiz) });
      } catch (e) {
        return fail(e.message);
      }
    }
  );
}