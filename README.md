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

## Data model and clash checks

`scripts/build_data.py` reads the source workbooks and writes `src/data/dataset.json` (faculty emails are left out). That file, its loader `src/data/index.ts` and the regression test `src/domain/dataset.test.ts` are git-ignored for now because they hold faculty names and hours; they exist only where the workbooks are. Run the script whenever the workbooks change:

```bash
python3 scripts/build_data.py
```

`src/domain/` holds the model and the rule engine. `analyse(dataset)` returns every clash, and `publishDecision(clashes, override)` applies the publishing rule from `data/RULES.md`.

| Rule | Severity | Source |
| --- | --- | --- |
| Faculty in two classes at once (combined sections and language or elective blocks count once) | Critical | 2.1 No clashes |
| Room double-booked; rooms 507 and 508 after 12:30; Auditorium booked | Critical | 2.1 No clashes, Rooms 507 and 508 |
| Section in two classes at once | Critical | 2.1 No clashes |
| Toastmasters on Saturday | Critical | 2.2 |
| Overlap involving a class with no end time in the source | Warning | assumed 45-minute length |
| Three classes in a row (a gap under 15 minutes joins classes; tea and lunch break the run) | Warning | 2.1 No three in a row |
| Class outside a faculty member's log-in or log-out | Warning | 2.1 Log-in and log-out |
| Third lab needed (fourth is critical) | Warning | 2.1 Laboratories, 3 Third laboratory |
| Class not at a fixed slot time; Toastmasters not a two-hour block on two consecutive days; room over capacity | Warning | 2.1, 2.2 |
| Same subject twice in a day (not externals); faculty code missing from the Faculty tab | Advisory | 3 Soft preferences |

Critical clashes block publishing; an administrator can override with a written reason. The tests include a check against the source workbook's own Checks tab: the engine finds the same five faculty overlaps and all six three-in-a-row cases.

## Project layout

```
src/domain/   types, time and slot helpers, model, clash engine (+ tests)
src/data/     dataset.json (generated) and its typed loader
src/          React + TypeScript application (placeholder page for now)
scripts/      build_data.py
data/         Rules and source workbooks (workbooks stay local)
docs/         Documentation (git-diagram.md)
```
