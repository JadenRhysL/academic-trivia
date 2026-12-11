# Academic Trivia

Hard, in-depth trivia across eleven academic fields. Built from the design doc:
https://claude.ai/artifact/1VjA4Wv5jFkvA5fzYzYUhY

## Run it

Needs Node 20 or newer.

```
npm install
npm run dev      # http://localhost:5173
npm test         # scoring and round-building tests
npm run build    # static site in dist/
```

## Keyboard

Home: Enter starts a round, R starts Review. Round: 1 to 4 pick a choice (or pick an item to move with ↑ ↓ in ordering questions), Enter submits, S skips, N (or Enter) goes to the next question, F flags it, M marks a rejected typed answer as correct.
Summary: Enter plays again.

## Adding questions

Questions live in `src/data/questions/`, one JSON file per field. Add a record to a file, or add a new file,
and it appears on the next build. A new `field` value becomes a new field on the Home screen.

```json
{
  "id": "phil-0006",
  "field": "Philosophy",
  "subfield": "Ancient",
  "tier": 2,
  "format": "multiple_choice",
  "prompt": "…",
  "choices": ["…", "…", "…", "…"],
  "answer": "…",
  "explanation": "1 to 3 sentences shown after answering.",
  "source": "Book or article",
  "url": "https://…",
  "tags": ["…"]
}
```

`answer` must exactly match one of the four `choices`. Tiers: 1 undergraduate, 2 advanced, 3 expert.

## Status

Milestone 1 (playable core): Home, Mixed round, multiple choice, scoring and streaks, round summary.
Milestone 2 (full formats): free text with forgiving matching and a "mark as correct" override, ordering (drag or ↑ ↓), numeric with tolerance, flagging with a Flagged list in Settings, and a bank validator that fails the build on a bad question. 150 questions, 15 per field.

`npm run validate` checks the bank on its own. Record fields per format: `choices` (multiple choice), `accepted` (free text), `items` in the right order (ordering), `tolerance` as a fraction or `toleranceAbs` plus optional `unit` (numeric).
Milestone 3 (progress): every answer is saved on the device (IndexedDB, falling back to localStorage), a Stats
screen (accuracy by field, subfield and tier, all time or last 30 days), Review mode with spaced review (a miss
returns after 1 day, then 3, 7 and 21 days), the 30-day no-repeat rule, and export / import (merging) in Settings.
The review schedule and stats are derived from the answer log, so imports always merge cleanly.
New Religion field; 220 questions, 20 per field.
Milestone 4 (modes and install): Subject deep dive (a field or subfield, difficulty rising), Timed blitz
(3 minutes, multiple choice only, each miss costs 5 seconds), Daily challenge (the same 5 questions for the
day, one per field, tiers 1,1,2,2,3, with history in Stats), a phone layout down to 360 px, and an installable
app that works offline (service worker via vite-plugin-pwa; it needs an https host, the artifact viewer blocks it).
2,002 questions: 182 per field, tiers 40/40/20, about 80% multiple choice. The correct answer is the longest choice in about 23% of multiple-choice questions (the validator caps this at 35%).
