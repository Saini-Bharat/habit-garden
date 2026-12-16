import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-haiku-4-5";

function getClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  return new Anthropic({ apiKey });
}

function firstText(content: Anthropic.ContentBlock[]): string {
  const block = content.find((b) => b.type === "text");
  return block && block.type === "text" ? block.text.trim() : "";
}

export async function coachInsight(summary: string): Promise<string> {
  const msg = await getClient().messages.create({
    model: MODEL,
    max_tokens: 400,
    system:
      "You are a warm, concise habit coach. Given a summary of the user's habits and recent activity, reply with 2 to 4 sentences of specific, encouraging insight: name one concrete pattern you notice and one small, actionable suggestion. No preamble, no lists, no headings, no em-dashes.",
    messages: [{ role: "user", content: summary }],
  });
  return firstText(msg.content);
}

export async function parseHabitText(text: string): Promise<string> {
  const msg = await getClient().messages.create({
    model: MODEL,
    max_tokens: 300,
    system:
      'Extract a single habit definition from the user sentence and reply with ONLY a JSON object, no prose and no code fences. Shape: {"name": string, "type": "checkbox" | "quantity", "unit"?: string, "goal"?: number, "schedule": number[]}. Use "quantity" (with unit and goal) when an amount, duration, or count is implied, else "checkbox". schedule is weekday numbers, 0=Sunday to 6=Saturday: all seven [0,1,2,3,4,5,6] if unspecified, [1,2,3,4,5] for weekdays, [0,6] for weekends.',
    messages: [{ role: "user", content: text }],
  });
  return firstText(msg.content) || "{}";
}
