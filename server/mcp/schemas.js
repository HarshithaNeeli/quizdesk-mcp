import { z } from "zod";

export const questionInput = z.object({
  text: z.string().min(1).max(2000).describe("The question text"),
  options: z.array(z.string().min(1).max(500)).min(2).max(6)
    .describe("2 to 6 answer options, plain text, no 'A)' or '1.' prefixes"),
  correctIndex: z.number().int().min(0)
    .describe("ZERO-BASED index of the correct option (0 = first option)"),
  explanation: z.string().max(2000).optional().describe("Short explanation of why the answer is correct"),
  marks: z.number().min(0).optional().describe("Marks for this question, default 1"),
});

// Validate each question separately so one bad question doesn't hide the others
export function validateQuestions(questions = [], startNumber = 1) {
  const valid = [];
  const errors = [];
  questions.forEach((q, i) => {
    const n = startNumber + i;
    const parsed = questionInput.safeParse(q);
    if (!parsed.success) {
      errors.push({ question: n, error: parsed.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ") });
      return;
    }
    if (parsed.data.correctIndex >= parsed.data.options.length) {
      errors.push({ question: n, error: `correctIndex ${parsed.data.correctIndex} is out of range for ${parsed.data.options.length} options` });
      return;
    }
    valid.push(parsed.data);
  });
  return { valid, errors };
}