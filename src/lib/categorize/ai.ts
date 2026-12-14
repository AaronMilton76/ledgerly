import "server-only";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";

/** AI categorization only runs when an OpenAI key is configured. */
export function isAIEnabled(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export type AITransaction = {
  id: string;
  description: string;
  merchant: string;
  amountCents: number;
};
export type AICategory = { id: string; name: string };
export type AISuggestion = { transactionId: string; categoryId: string; confidence: number };

const BATCH_SIZE = 40;

/**
 * Asks the model to pick one of the user's categories for each transaction.
 * Only the description, merchant and amount are sent: no names or account numbers.
 * Answers that name an unknown category or transaction are dropped.
 * Returns [] when AI is disabled.
 */
export async function categorizeWithAI(
  txs: AITransaction[],
  categories: AICategory[],
): Promise<AISuggestion[]> {
  if (!isAIEnabled() || txs.length === 0 || categories.length === 0) return [];

  const client = new OpenAI();
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-5-mini";
  const idByName = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));
  const names = categories.map((c) => c.name);

  // The model must answer with exactly this shape; the SDK validates it for us.
  const schema = z.object({
    results: z.array(
      z.object({
        ref: z.number().int().describe("The ref number of the transaction"),
        category: z.enum(names as [string, ...string[]]),
        confidence: z.number().min(0).max(1).describe("0 = guess, 1 = certain"),
      }),
    ),
  });

  const suggestions: AISuggestion[] = [];
  for (let start = 0; start < txs.length; start += BATCH_SIZE) {
    const batch = txs.slice(start, start + BATCH_SIZE);
    const lines = batch.map((t, i) => {
      const direction = t.amountCents < 0 ? "spent" : "received";
      const dollars = (Math.abs(t.amountCents) / 100).toFixed(2);
      return `${i}: ${t.description} | merchant: ${t.merchant} | ${direction} $${dollars}`;
    });

    const response = await client.responses.parse({
      model,
      input: [
        {
          role: "system",
          content:
            "You categorize a Canadian university student's bank transactions. " +
            "For each transaction pick the single best category from the allowed list. " +
            "Use a low confidence when the merchant is ambiguous.",
        },
        { role: "user", content: `Transactions (ref: details):\n${lines.join("\n")}` },
      ],
      text: { format: zodTextFormat(schema, "categorized_transactions") },
    });

    for (const r of response.output_parsed?.results ?? []) {
      const tx = batch[r.ref];
      const categoryId = idByName.get(r.category.toLowerCase());
      if (tx && categoryId) {
        suggestions.push({ transactionId: tx.id, categoryId, confidence: r.confidence });
      }
    }
  }
  return suggestions;
}
