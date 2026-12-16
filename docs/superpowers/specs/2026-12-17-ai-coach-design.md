# Habit Garden: AI Coach + Natural-Language Add (Design Increment)

**Date:** 2026-12-17
**Status:** Approved (design). Builds on `main`.

## 1. Summary

Two Claude-powered, server-side features:
1. An on-demand **habit coach** that produces a short, specific insight from the
   user's habits and recent activity.
2. **Natural-language habit add**: the user types a sentence and Claude parses it
   into habit fields that prefill the add form.

Both run on `claude-haiku-4-5` (cheap, sufficient), via a single Claude API call
each. No agent, no tools.

## 2. Stack

`@anthropic-ai/sdk` (TypeScript). All Claude calls are server-side; the API key
never reaches the browser. `ANTHROPIC_API_KEY` env, read at call time. The
Anthropic client is constructed lazily inside the call (like the Resend seam), so
a build without the key still succeeds. Model constant: `claude-haiku-4-5`.

## 3. Boundaries

- `lib/ai.ts` (the Claude seam, lazy client, the only file importing the SDK):
  - `coachInsight(summary: string): Promise<string>` : one `messages.create`,
    short system prompt, returns the text.
  - `parseHabitText(text: string): Promise<string>` : one `messages.create` that
    instructs Claude to return ONLY a JSON object with the habit fields; returns
    the raw JSON text (defensive parsing happens in the pure helper).
- `lib/coach.ts` (pure, unit-tested, no I/O):
  - `buildCoachSummary(habits, stats, today): string` : a compact, deterministic
    digest of habit names, types, schedules, streaks, and recent completion.
  - `normalizeParsedHabit(rawJson: string): NormalizedHabit | null` :
    `JSON.parse` in a try/catch, then validate/clamp (type in checkbox|quantity,
    schedule filtered to 0..6 and defaulted to all-7 if empty, numeric goal, unit
    string, non-empty name) ; returns null on malformed or invalid input.
- `lib/users.ts` additions: `getCachedInsight(userId)` / `setCachedInsight(userId, text)`
  store `coachInsight` + `coachInsightAt` on the user doc for a ~6h cache.
- `actions/ai.ts`:
  - `getCoachInsightAction()` : auth ; if a cached insight is < 6h old, return it ;
    else build the summary from the user's habits + stats, call `coachInsight`,
    cache it, return it.
  - `parseHabitTextAction(text)` : auth ; call `parseHabitText` ; normalize ;
    return the fields or an error.
- UI: a "Coach" card with a **Get insight** button on the dashboard ; a
  **Describe a habit** text box on the Habits page that prefills the add form.

## 4. Robustness

- Structured output is prompt-instructed JSON parsed defensively in
  `normalizeParsedHabit` (it returns null rather than throwing on anything
  unexpected), so a malformed model response degrades to "could not parse, fill
  the form manually", never a crash. (Schema-guaranteed `output_config.format` is
  a later hardening.)
- The coach is cached ~6h per user, so repeated clicks do not re-bill.

## 5. Testing

- Pure: `buildCoachSummary` (deterministic digest from sample data) ;
  `normalizeParsedHabit` (valid input, out-of-range schedule filtered, invalid
  type, missing name, non-numeric goal, malformed JSON all handled).
- Data-layer: `getCachedInsight`/`setCachedInsight` round-trip + freshness.
- The live Claude calls sit behind `lib/ai.ts`; tests never import it. Live coach
  and parse are deferred to the owner (needs `ANTHROPIC_API_KEY`).

## 6. Out of scope (later, flagged)

- Rate-limiting / per-user daily cap on the AI endpoints. Open signup plus
  unbounded AI calls is a cost vector; the 6h coach cache mitigates the coach, but
  a cap is needed before heavy public traffic. Not built in v1.
- Schema-guaranteed structured output (`output_config.format`).
- Automatic weekly coach (cron). We chose on-demand.
