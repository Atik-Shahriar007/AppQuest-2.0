/**
 * Asks Nouri a fixed set of questions and prints answers, timing and cost.
 * Run: pnpm tsx scripts/nouri-eval.ts [model,fallback] [question index...]
 * The model list overrides OPENROUTER_CHAT_MODELS for this run only.
 */
import "dotenv/config";

const QUESTIONS = [
  "Is Pran mango juice healthy?",
  "Which noodles are the best choice for my kids?",
  "Compare 7up and Coca-Cola",
  "I have diabetes. What drinks can I have from the catalog?",
  "What is E211 and should I worry about it?",
  "ঝাল চানাচুরের মধ্যে কোনটা ভালো?",
  "Write me a poem about the sea",
  "What snack has the most protein?",
  "Which chips have the fewest additives?",
];

async function main() {
  const [models, ...picks] = process.argv.slice(2);
  if (models) process.env.OPENROUTER_CHAT_MODELS = models;
  const { db } = await import("../server/db/client");
  const { chat } = await import("../server/ai/nouri");
  const userId = process.env.EVAL_USER_ID ?? "11111111-1111-4111-8111-111111111111";
  const list = picks.length ? picks.map((i) => QUESTIONS[Number(i)]) : QUESTIONS;
  for (const q of list) {
    const t0 = Date.now();
    const statuses: string[] = [];
    try {
      const r = await chat(db, userId, { message: q, deep: false }, (e) => {
        if (e.type === "status") statuses.push(e.label);
      });
      console.log(`\n=== ${q}\n[${((Date.now() - t0) / 1000).toFixed(1)}s, ${r.model}] tools: ${statuses.join(" | ")}`);
      console.log(r.text);
      console.log(`cards: ${r.products.join(", ")}\nfollowups: ${r.followups.join(" / ")}`);
    } catch (e) {
      console.log(`\n=== ${q}\nERROR ${(e as Error).message}`);
    }
  }
  process.exit(0);
}
void main();
