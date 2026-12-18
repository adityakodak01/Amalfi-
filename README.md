# Cortona

Hybrid lifting, running and nutrition coach. This repo is a complete Base44 project:
the app, its AI backend and its data models.

## Put it on Base44 (one time, about 5 minutes)

You need Node.js 20.19 or newer ([nodejs.org](https://nodejs.org)) and a Base44 account.

```bash
cd apollo-method
bash scripts/setup.sh
```

That script:
1. installs packages
2. signs you in to Base44 (opens your browser)
3. creates a new Base44 app called **Cortona** and links this folder to it
4. deploys the data models, the backend functions and the site

Then open the app with `npx base44@latest site open`, or find it on your Base44 dashboard.

### Ship an update later

```bash
npm run ship
```

### Connect GitHub (optional, recommended)

In the Base44 editor, connect the app to GitHub. After that, Base44 and the repo stay in sync:
edits in the Base44 editor are pushed to `main`, and changes merged to `main` come back to Base44.
The branch must be named `main`. Once GitHub is connected, publish from Base44 rather than with
`npm run ship`, so the two don't overwrite each other.

## What's in here

| Path | What it is |
| --- | --- |
| `index.html` | The whole app (UI, plan engine, logging). Self-contained. |
| `src/bridge.js` | Connects the app to Base44: AI calls and feedback. |
| `base44/functions/apolloAI` | Runs every AI feature (meal photos, label and menu scans, meal ideas, weight coach, weekly review) on Claude Opus 5.5 via Base44's `InvokeLLM`. |
| `base44/functions/submitFeedback` | Saves tester feedback. |
| `base44/functions/trackEvents` | Anonymous usage events and crash reports. |
| `base44/functions/cloudBackup` | Private backup of each tester's data, keyed by a hash of their backup code. |
| `base44/functions/foodLookup` | Barcode lookup in Open Food Facts. Stores nothing. |
| `base44/entities/BetaFeedback` | Tester reports. Read them in the dashboard under **Data → BetaFeedback**. |
| `base44/entities/TesterEvent` | What testers do: app_open, onboarding_done, tab, workout_done, run_saved, meal_logged, weigh_in, ai, feedback_sent, install, cloud_restore, error. |
| `base44/entities/CloudBackup` | Backups. Only the function can read them. |
| `public/` | App icon and install manifest (Add to Home Screen opens full screen). |
| `scripts/sync-app.py` | Rebuilds `index.html` from a standalone app file. |
| `base44/entities/Workout, RunLog, MealLog, WeighIn, TrainingProfile` | Ready for accounts and sync (phase 2). The app doesn't write to them yet. |
| `base44/config.jsonc` | App name, visibility, build settings. |

## How it works today

- **Training data lives on each tester's phone** and is **backed up automatically** (15 s after
  changes) under an anonymous 32-character backup code. You → Cloud backup shows the code; a new
  phone can restore it from the first onboarding screen ("Have a backup code?").
- **Usage events and crashes** are sent anonymously in batches, so you can see what testers do.
- **Install:** on iPhone, Home shows "Add Cortona to your Home Screen". Installed, it opens full
  screen, and Safari won't clear its storage after 7 days without a visit.
- **AI features** go through the `apolloAI` backend function. Photos are uploaded to private
  storage with a 10-minute link, then sent to the model. Uses Base44 integration credits.
- **Feedback** from You → Send feedback lands in the `BetaFeedback` table.
- The app is **public** (`visibility` in `base44/config.jsonc`) so testers can open the link
  without signing up.

## Settings

- **Model:** defaults to `claude_opus_5_5`. To change it without a code change, add a secret:
  `npx base44@latest secrets set APOLLO_MODEL=claude-sonnet-5`
- **Logs:** `npx base44@latest logs`

## Known limits (web app)

- No phone haptics on iPhone (Safari blocks web vibration). The app already calls native haptics
  when wrapped by Capacitor, a WKWebView `haptic` message handler, or React Native.
- GPS tracking pauses when the screen locks. Testers should keep the screen on during runs.
- The `apolloAI` function is public. If testing opens up widely, require login
  (`visibility: "private"`) or add per-user limits to protect credits.

## Local development

```bash
npm install
npm run dev            # app only; AI features need the Base44 backend
npx base44@latest dev  # app plus a local Base44 backend
```
