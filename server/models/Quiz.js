import mongoose from "mongoose";
import { generateSlug } from "../utils/slug.js";

const questionSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true, maxlength: 2000 },
  options: {
    type: [{ type: String, trim: true, maxlength: 500 }],
    validate: {
      validator: (arr) => arr.length >= 2 && arr.length <= 6 && arr.every((o) => o.length > 0),
      message: "A question needs 2 to 6 non-empty options",
    },
  },
  correctIndex: { type: Number, required: true, min: 0 },
  explanation: { type: String, trim: true, maxlength: 2000, default: "" },
  marks: { type: Number, default: 1, min: 0 },
});

// correctIndex must point to a real option
questionSchema.pre("validate", function (next) {
  if (this.options && this.correctIndex >= this.options.length) {
    this.invalidate("correctIndex", "correctIndex must be a valid option index");
  }
  next();
});

const quizSchema = new mongoose.Schema(
  {
    slug: { type: String, unique: true, index: true, default: generateSlug },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    subject: { type: String, trim: true, maxlength: 100, default: "" },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    durationMinutes: { type: Number, min: 1, max: 600, default: null }, // null = no timer
    shuffleQuestions: { type: Boolean, default: false },
    shuffleOptions: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: false }, // drafts are private
    allowRetake: { type: Boolean, default: false },
    requireRollNo: { type: Boolean, default: false },
    showAnswers: { type: Boolean, default: true }, // show correct answers after submit
    questions: { type: [questionSchema], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model("Quiz", quizSchema);