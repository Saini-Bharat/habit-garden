# Habit Garden

A small, personal habit tracker with a hand-made, bullet-journal feel. Check off
daily habits, count quantities (minutes, reps, pages), keep streaks alive, and
watch a month calendar and 30-day heatmaps fill in as you go.

## Features

- Checkbox and quantity habits, each with an emoji and its own color accent
- A "Today" view to log habits in one tap
- A month calendar you can click into to edit any past day
- Per-habit 30-day heatmap strips and current-streak chips
- A stats page with totals, current streaks, and best streaks
- Light and dark themes, tuned for readable contrast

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

### Timezone

"Today" and streaks are decided by the server's clock, so set `TZ` to your own
IANA timezone (for example `Asia/Kolkata`). On Vercel, add `TZ` to the project
Environment Variables. Locally, start the dev server with it set:

```bash
TZ=Asia/Kolkata npm run dev
```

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
