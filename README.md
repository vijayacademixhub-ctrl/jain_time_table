# CMS Business School · Timetable Platform

Timetable management platform for **CMS Business School, Jain (Deemed-to-be) University, Lalbagh Campus**, Even Semester 2026–27.

The earlier front-end demo (generated sample data, simulated email and assistant) has been removed. The project is being rebuilt from the real source data and rules in `data/`.

## Source data and rules

| File | Contents |
| --- | --- |
| `data/RULES.md` | Hard rules, soft preferences, exceptions, open items and website decisions (from `Timetable_rules_and_notes.docx`) |
| `data/source/Timetable_data_-_website.xlsx` | Timetable (one row per section, day and slot), faculty, sections, courses, allotment, class teachers, rooms, externals, items to confirm, automatic checks |
| `data/source/Calendar_and_holidays_-_website.xlsx` | Academic events and holidays |
| `data/source/Copy_sheet_vs_test_site.xlsx` | Differences between the copy sheet and the earlier test site |
| `data/source/Timetable_rules_and_notes.docx` | Original rules document |

The workbooks contain faculty work emails and log-in times, so `data/source/` is excluded from git (see `.gitignore`) until the repository is confirmed private.

## Run and build

Requires Node 20.19 or later.

```bash
npm install
npm run dev
```

```bash
npm run build
```

Other checks: `npm run typecheck`, `npm run lint`, `npm test`.

## Deploy to Vercel

1. In Vercel, choose **Add New Project** and import `vijayacademixhub-ctrl/jain_time_table`.
2. The settings are read from `vercel.json` (Vite, `npm run build`, output `dist`). Single-page routing rewrites and caching headers are already defined there.
3. Every push to `main` deploys to production; other branches get preview URLs.

Secrets such as API keys belong in Vercel **Environment Variables** (server side only), never in code or the repository.

## Project layout

```
src/     React + TypeScript application (placeholder page for now)
data/    Source workbooks and rules
docs/    Documentation (git-diagram.md)
```
