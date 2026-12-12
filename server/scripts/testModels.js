import "dotenv/config";
import mongoose from "mongoose";
import Quiz from "../models/Quiz.js";

await mongoose.connect(process.env.MONGODB_URI);

const quiz = await Quiz.create({
  title: "Test quiz",
  subject: "Biology",
  questions: [
    { text: "What do plants release in photosynthesis?", options: ["Oxygen", "Carbon dioxide"], correctIndex: 0 },
  ],
});
console.log("Created. slug =", quiz.slug, "| published =", quiz.isPublished);

// This one must FAIL (correctIndex out of range)
try {
  await Quiz.create({ title: "Bad", questions: [{ text: "Q", options: ["a", "b"], correctIndex: 5 }] });
  console.log("ERROR: invalid quiz was saved");
} catch (e) {
  console.log("Validation works:", e.message);
}

await Quiz.deleteMany({ title: { $in: ["Test quiz", "Bad"] } });
await mongoose.disconnect();