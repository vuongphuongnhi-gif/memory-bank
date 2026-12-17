# Memory Bank case desk

**Live app:** https://vuongphuongnhi-gif.github.io/memory-bank/

A case desk for fund-onboarding teams that stops them re-solving problems they have already solved.
Every case walks through the same five stages. At each stage the app lists every part of the case to check,
shows how often that part went wrong on similar past cases, and sticks a note right where a past fix applies.

![Case C-131 at the Investor submissions stage](docs/screenshot.png)

> All cases, people, law firms, fund admins and investors in this repo are made-up sample data.

## The problem

The team keeps re-solving problems it has already solved. Past fixes are buried in folders, tickets and the inboxes
of people who have left, so each new case starts from zero, and nobody can see what is different this time.

## How it works

1. **Open or create a case.** Enter the client, fund type (private equity, venture capital, private credit, real estate, infrastructure),
   fund series and number (pre-filled with the client's next fund, e.g. Fund IV), law firm, fund admin, domicile, vehicles and first close.
   The app picks an owner (whoever has worked most with that law firm and fund admin) and lists what is new this time,
   such as a first Luxembourg vehicle or a first private credit fund for this client.
2. **Work through the stages:** Scoping → Build documents → Counsel review → Investor submissions → Fund admin export.
   Each stage is a checklist of the parts of the case for that stage. Ticks are saved.
3. **Each part shows its history:** "Went wrong on 5 of 10 similar cases", with the cases and what fixed them.
   The part that goes wrong most often is flagged.
4. **Sticky notes sit on the part they are about:**
   - yellow: lessons from the team's Memory Bank sheet
   - green "New": fixes saved on other cases with the same law firm (or fund admin, from stage 4)
   - pink: notes written on this case
5. **Problems become tickets at the stage they happen,** with their emails inside. A new ticket shows who it goes to
   and the same problem from past cases. When it is fixed, the owner writes one line on what worked and ticks
   "save as a lesson". From then on it appears as a sticky note on every similar case.
6. **"Done: move to the next stage"** moves the case forward.

### What counts as "similar"

A closed case scores points for sharing the law firm (3), fund admin (2), client (2), fund type (1), each domicile (1) and structure (1).
The ten best matches with a score of 3 or more are used. At counsel review only cases with the **same law firm** count,
because that stage is about how that firm reviews. If there are none, the app says there is no memory yet rather than
borrowing another firm's comments.

Fund type is a light signal on purpose: the law firm shapes the documents far more than the asset class does.

### Vehicles

A vehicle is one legal entity that investors sign into. One fund raise often has several: for example a Cayman
main fund, a Luxembourg parallel fund for European investors and a feeder for US tax-exempt investors. Each vehicle
needs its own subscription documents, signature pages and AML checks, so more vehicles means more work.

### Design principles

- Keep the team's workflow: tickets and emails stay the unit of work; the only new habit is one line of "what worked".
- Automate what is not error-prone (routing, tagging, counting); people write the fixes and decide what is a lesson.
- Built for entry-level case owners who check rather than decide: every stage is an obvious checklist.

## Run it locally

Needs Node.js 20 or later.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests for the matching, pain-point and routing rules
npm run build    # production build in dist/
```

## Project structure

```
src/
  data/seed.json          sample data: 32 cases, 128 tickets, 205 emails, 32 lessons
  lib/types.ts            data model (Case, Ticket, Email, Lesson, Note)
  lib/stages.ts           the five stages and the parts checked at each one
  lib/memory.ts           the memory: similar cases, pain points, lessons, routing (pure functions)
  lib/memory.test.ts      tests for lib/memory.ts
  lib/store.tsx           app state, saved in the browser
  components/             CaseList, CaseView, PartRow, Tickets, NewCase
.github/workflows/        runs the tests, builds and deploys to GitHub Pages on every push to main
```

## Data and storage

This version saves everything in the visitor's browser (localStorage), starting from the sample data, so anyone
can try it without an account. "Download all data (JSON)" exports it; "Reset to sample data" starts over.

To share one memory across a team, replace `src/lib/store.tsx` with calls to a shared API and database.
Nothing else changes: all the matching logic lives in `src/lib/memory.ts`. In production, tickets and emails would
flow in automatically from the team's ticketing system and inboxes, so nobody has to copy anything.

## Security notes

- All text people type is rendered by React as plain text; the app never injects HTML.
- Saved data is checked on load. If it is missing or damaged, the app falls back to the sample data.
- Text fields have length limits.
- No secrets, keys or personal data are in the repo.
