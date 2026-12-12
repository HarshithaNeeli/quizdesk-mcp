import mongoose from "mongoose";

const answerSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    // The option's index in the ORIGINAL stored order (not the shuffled position)
    selectedIndex: { type: Number, default: null }, // null = unanswered
  },
  { _id: false }
);

const attemptSchema = new mongoose.Schema({
  quizId: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true, index: true },
  studentName: { type: String, required: true, trim: true, maxlength: 100 },
  rollNo: { type: String, trim: true, maxlength: 50, default: "" },
  studentKey: { type: String, required: true }, // normalized name + roll, from utils/normalize.js
  attemptNo: { type: Number, default: 1 }, // 2, 3... only when the quiz allows retakes
  answers: { type: [answerSchema], default: [] },
  score: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  percentage: { type: Number, default: 0 },
  status: { type: String, enum: ["in_progress", "submitted"], default: "in_progress" },
  late: { type: Boolean, default: false }, // submitted after time limit + grace
  startedAt: { type: Date, default: Date.now },
  submittedAt: { type: Date, default: null },
  timeTakenSeconds: { type: Number, default: null },
});

// Same student can't have the same attempt number twice (blocks double submission)
attemptSchema.index({ quizId: 1, studentKey: 1, attemptNo: 1 }, { unique: true });

export default mongoose.model("Attempt", attemptSchema);