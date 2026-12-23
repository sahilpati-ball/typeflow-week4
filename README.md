# TypeFlow

A modern, minimalist typing speed test studio built with plain HTML, CSS, and JavaScript.

## Features

- **Two test modes** — Time (15/30/60s) and Quote (type the full passage)
- **5 passage categories** — General English, Technology, Science, Philosophy, Productivity (16 original passages)
- **Live stats** — WPM, Accuracy, Errors, and Timer rendered in a responsive 4-card grid (2×2 on mobile)
- **Accurate WPM formula** — `(correct chars ÷ 5) ÷ elapsed minutes`
- **Live progress bar & status pill** — tracks elapsed time (Time mode) or passage completion (Quote mode)
- **Accessible visual feedback** — color + underline + tinted highlight for errors, crisp inline SVG icons, visible focus rings, and `prefers-reduced-motion` support
- **Personal best** persisted in `localStorage` (`typeflow_pb`)
- **Sound toggle** — subtle keystroke feedback via Web Audio API (no audio files; plays only on new characters, not backspace)
- **Theme toggle** — Dark (default, Obsidian & Teal) and Light (Warm Paper & Deep Teal), synced with `<meta name="theme-color">`
- **Keyboard shortcuts** — `Tab`, `Esc`, `Ctrl+Enter`, `S`, `T`, `?`
- **Responsive** — tested on phone (`375px`) and laptop (`1280px`) with `≥44px` mobile touch targets
- **AI Coach (Week 5)** — After a test, click **Ask AI Coach** to send your passage, typed text, and app-computed WPM/accuracy to `/api/coach` (powered by Gemini via Vercel env var `GEMINI_API_KEY`). Shows your **3 weakest keys** and **one short practice tip**, with friendly error handling if the AI fails or returns an invalid reply.
- **Prompts in `prompts.js`** — All AI Coach prompts live in `prompts.js` for easy editing and before/after comparison.
- **Zero frameworks** — plain HTML, CSS, and JavaScript only (Google Fonts only)

## Project Structure

```text
typeflowfinal/
├── index.html                  # App shell, semantic HTML, inline SVG icons
├── style.css                   # Design tokens, dark + light themes, responsive layout
├── script.js                   # Typing engine, timer, stats, progress UI, localStorage
├── AGENTS.md                   # Project rules for AI agents
├── .agents/skills/             # Installed ui-ux-pro-max skill (from nextlevelbuilder/ui-ux-pro-max-skill)
├── vercel.json                 # Static Vercel deployment config
├── netlify.toml                # Optional Netlify deployment config
└── README.md
```

## Running Locally

Open `index.html` directly in Chrome or Edge — no server or build step needed.

## Deploying to GitHub & Vercel

1. **Create a new GitHub repository** (e.g., `typeflow`), then run inside this folder:

   ```bash
   git init
   git add .
   git commit -m "Redesign TypeFlow with ui-ux-pro-max"
   git branch -M main
   git remote add origin https://github.com/<your-username>/typeflow.git
   git push -u origin main
   ```

2. **Deploy on Vercel**:
   - Go to [vercel.com/new](https://vercel.com/new) and sign in with GitHub
   - Import your `typeflow` repository
   - Keep **Framework Preset** as `Other` (no build command needed) and click **Deploy**
   - Open your live Vercel URL in a **private/incognito window** to verify it works for anyone

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Tab` | Focus input / Restart |
| `Esc` | Restart test |
| `Ctrl` + `Enter` | Next passage |
| `S` | Toggle sound |
| `T` | Toggle theme |
| `?` | Show shortcuts |
