# Habit Garden

A small, personal habit tracker with a hand-made, bullet-journal feel. Check off
daily habits, count quantities (minutes, reps, pages), keep streaks alive, and
watch a month calendar and 30-day heatmaps fill in as you go.

## Features

- Checkbox and quantity habits, each with an emoji and its own color accent
- Per-weekday schedules (rest days) and a streak-freeze pool that protects a run
- Edit and reorder your habits from the Habits page
- A "Today" view to log habits in one tap
- A month calendar you can click into to edit any past day
- Per-habit 30-day heatmap strips and current-streak chips
- A stats page with totals, current streaks, and best streaks
- Light and dark themes, tuned for readable contrast
- An AI coach that gives a short, specific insight on your habits, plus
  natural-language habit add (describe a habit in a sentence and it prefills
  the form)

## Getting started

Install dependencies and run the dev server:

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Configuration

Copy `.env.local.example` to `.env.local` and fill in the values (database
connection and Google sign-in credentials). The example file lists every key the
app expects.

The app supports Google OAuth and email/password sign-in with open signup at `/signup`.

### Email

Password reset and email verification are sent via Resend. Set `RESEND_API_KEY`
and `EMAIL_FROM`. To deliver to any address (not just your own), verify a sending
domain in Resend.

### Timezone

Timezone is detected automatically from the browser, so no configuration is needed.

### AI coach

The coach insight and natural-language habit add call an AI model behind the
scenes. Set `ANTHROPIC_API_KEY` to enable them. Insights are generated on
demand and cached per user for a few hours, so repeated requests do not
re-bill.

## Scripts

- `npm run dev` runs the local development server
- `npm run build` creates a production build
- `npm run start` serves the production build
- `npm run test` runs the test suite
- `npm run lint` runs the linter

## Project layout

- `app/` routes and pages (Today, Habits, Stats, Login)
- `components/` UI building blocks (habit rows, calendar, heatmaps, streak chip)
- `actions/` server actions for creating habits and writing logs
- `lib/` domain logic (dates, habits, logs, streaks, stats)
