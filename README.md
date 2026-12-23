# Vajeh

An offline-first English–Persian vocabulary trainer with spaced repetition (SM-2) and a minimalist dark frosted-glass interface. No backend, no account, and no internet connection required after the first load.

**Live App:** [kheirparham-eng.github.io/Vajeh](https://kheirparham-eng.github.io/Vajeh/)

---

## Features

- **Offline-First & Private** — All entries, review schedules, and daily progress are saved automatically in your browser's `localStorage`.
- **Portable JSON Backups** — Export your entire deck and SM-2 progress to a `.json` file anytime, and import on another device with either **Merge** or **Replace** mode.
- **Bilingual LTR / RTL Typography** — Pairs Fraunces & Plus Jakarta Sans for English with Vazirmatn for Persian (`dir="rtl"`) and IBM Plex Mono for IPA transcriptions.
- **SM-2 Spaced Repetition Studio** — Dedicated 3D-flipping flashcard view for words due today, showing exact next-interval previews for **Again**, **Hard**, **Good**, and **Easy**, plus a non-destructive **Practice All** mode.
- **Built-in Pronunciation** — Listen to English words directly in the browser using the Web Speech API.
- **Fast Vocabulary Management** — Add, edit, reset, or delete words with English word/phrase, Persian meaning, optional IPA, part of speech, example sentence, and tags. Filter instantly by live search, tag, mastery status (`New`, `Learning`, `Mastered`), or due date.

---

## Keyboard Shortcuts (Study Mode)

| Key | Action |
| :--- | :--- |
| `Space` | Flip the current flashcard |
| `1` | Rate **Again** (re-queue in current session) |
| `2` | Rate **Hard** |
| `3` | Rate **Good** |
| `4` | Rate **Easy** |
| `P` | Pronounce the English word |

---

## Tech Stack

- **React 19** + **TypeScript**
- **Vite**
- **Tailwind CSS v4**
- **Lucide React** icons

---

## Local Development

```bash
git clone https://github.com/kheirparham-eng/Vajeh.git
cd Vajeh
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the local Vite development server on port 3000 |
| `npm run build` | Build the production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`) |

---

## JSON Import Format

You can import either a backup exported from Vajeh or a plain JSON array of word objects:

```json
[
  {
    "english": "ephemeral",
    "persian": "گذرا، ناپایدار، زودگذر",
    "ipa": "/ɪˈfem.ər.əl/",
    "partOfSpeech": "adjective",
    "example": "Autumn light has an ephemeral warmth that fades within minutes.",
    "tags": ["literature", "nuance"]
  }
]
```

Only `english` and `persian` are required; missing SM-2 scheduling fields are initialized automatically.

---

## Deployment (GitHub Pages)

This repository includes a GitHub Actions workflow at `.github/workflows/deploy-pages.yml` that automatically builds and publishes the app to GitHub Pages on every push to `main`.

1. Open **Settings → Pages** in your GitHub repository.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Push to `main` (or run **Deploy to GitHub Pages** manually from the **Actions** tab).
