# Memory Bank case desk

**Live app:** https://vuongphuongnhi-gif.github.io/memory-bank/

A case desk for fund-onboarding teams that stops them re-solving problems they have already solved.
Every case walks through the same five stages. At each stage the app lists the parts of the case to review, one line each:
any open problem, how often that part went wrong on similar past cases, and how many notes it has. Open a part to see
the problems, the notes from past fixes and what happened before. The details stay behind a click, so the page stays short.

![Case C-131 at the Investor submissions stage](docs/screenshot.png)

> All cases, people, law firms, fund admins and investors in this repo are made-up sample data.

## The problem

The team keeps re-solving problems it has already solved. Past fixes are buried in folders, tickets and the inboxes
of people who have left, so each new case starts from zero, and nobody can see what is different this time.

## How it works

1. **Type your name, press Enter, and you are on your case.** The welcome screen asks "What's your name?". A teammate's
   name makes you that teammate; any other name takes over the sample case owner (Linh Pham in the sample data), so you
   land on C-131 as its owner. After that, the start screen shows "+ New case" and only your own open cases (search
   finds any case, open or closed), and "Change name" asks again. Under the case title, one short paragraph says what the case is:
   fund type, domicile, lawyers, fund admin, owner and first close. That is the only place these facts appear.
   The case opens on the stage it is at; the stage cards say which stages still have open problems, and the part to
   start with is marked "Start here". To create a case, enter the client, fund type (private equity, venture capital,
   private credit, real estate, infrastructure), fund number (pre-filled with the client's next fund, e.g. Fund IV),
   law firm, fund admin, domicile and first close (template, vehicles and investors sit under "More details").
   The app picks an owner (whoever has worked most with that law firm and fund admin) and lists what is new this time,
   such as a first Luxembourg vehicle or a first private credit fund for this client.
2. **Work through the stages:** Scoping → Build documents → Counsel review → Investor submissions → Fund admin export.
   Each stage lists the parts of the case to review; tick "reviewed" as you go.
3. **Each part is one line until you open it:** "Went wrong on 5 of 10 similar cases", any open problem and the number
   of notes. Opened, it shows the open problems, the notes, what happened on the similar cases and buttons to
   "Report a problem here" or "Add a tip here". One colour per meaning on the left edge: red = an open problem,
   amber = went wrong on 30% or more of similar cases, blue = the team has no memory of this yet, green = reviewed.
   Parts with no past problems fold into one line each under "No past problems".
4. **Sticky notes sit on the part they are about:**
   - yellow: lessons from the team's Memory Bank sheet
   - green "Sara's fix": fixes saved on other cases with the same law firm (or fund admin, from stage 4), named after who fixed it
   - pink "Linh's tip": a tip someone wrote on a part, named after them, with "Add a tip here" on the part.
     (A tip is something worth knowing; a problem is something that went wrong.)
   - blue "No memory: start here": what to ask first when the law firm, fund admin, domicile or fund type is new
5. **Report a problem on the part it is about** (internally a "ticket"), with its emails inside. Emails not yet on a
   problem are listed at the end of the stage, above the "Done" button.
   The form shows who it goes to and the same problem from past cases. When it is fixed, the owner writes one line on
   what worked and ticks "save as a lesson". From then on it appears as a sticky note on every similar case.
   A fixed problem that comes back can be reopened.
6. **"Done: move to the next stage"** moves the case forward. If parts are not reviewed or problems are still open,
   the app says which and asks first. Closing a case always asks. Every move can be undone.
7. **Closed cases are read only.** They are the record that feeds the sticky notes on new cases, so problems can only be
   reported, fixed or emailed on open cases.
8. **Every note links to its source cases.** Clicking a case number opens a panel with what happened on that case, so you keep your place; "Open full case" goes there and shows a "Back to" link. Notes over six months old ask "Still true? Confirm", so old advice gets checked.

### A completely new case

When nothing in the past is really alike (fewer than 3 closed cases score 3 or more), the app says so and the counts
are marked as rough. It then falls back to two things that still help:

- **First-time advice** on the part where the team has no memory, turned from what went wrong with other firms,
  admins and domiciles into a question to ask up front (for a new fund admin: "Ask for a sample import file before
  exporting", because three admins rejected a first file).
- **What usually goes wrong across all past cases** at that part, with what fixed it.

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

### Lessons borrowed from AI legal document review

[Harvey's guide to AI document review](https://www.harvey.ai/blog/ai-legal-document-review) argues that speed is not
enough: results must be consistent and easy to defend. The app follows the same rules:

- **Source-backed:** every count and sticky note names and links the cases it came from, so anyone can check it.
- **Standardised workflow:** every case runs through the same five stages and the same parts, so nothing depends on
  who is asking.
- **Automate the clearly defined, keep people on judgement:** matching, counting and routing are automatic;
  deciding what worked, what counts as a lesson and whether it is still true stays with people.
- **Incomplete records lower accuracy:** emails not on a ticket and weak matches are shown, not hidden.

### Design principles

- Keep the team's workflow: tickets and emails stay the unit of work; the only new habit is one line of "what worked".
- Automate what is not error-prone (routing, tagging, counting); people write the fixes and decide what is a lesson.
- Built for entry-level case owners who check rather than decide: what needs doing is at the top, every stage is an obvious checklist,
  and fund terms (NIGO, KYC, W-8BEN-E, FATCA…) explain themselves on hover or tap, with the full list under "Words we use".
- Red only where something is at risk, amber for new or watch, green for done; one filled lime button per screen (the stage move).
- Works on a phone: one-row header, a stage picker instead of the stepper, the case list slides over the page, 44px tap targets.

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
  data/seed.json          sample data: 32 cases, 165 tickets, 224 emails, 32 lessons
  lib/types.ts            data model (Case, Ticket, Email, Lesson, Note)
  lib/stages.ts           the five stages and the parts checked at each one
  lib/memory.ts           the memory: similar cases, pain points, lessons, routing (pure functions)
  lib/memory.test.ts      tests for lib/memory.ts
  lib/review.test.ts      tests for risk levels, confirm timing, dates, terms, data loading and what needs doing
  lib/glossary.ts         plain-language meanings of the fund terms
  lib/store.tsx           app state, saved in the browser (store.test.ts checks saved data is merged safely)
  components/             CaseList, CaseView, PartRow, Tickets, NewCase, CaseBrief (the one-paragraph summary), Peek, Term
.github/workflows/        runs the tests, builds and deploys to GitHub Pages on every push to main
```

## Problems (tickets) in one sentence

A problem, called a ticket in the data, is a written note that something went wrong on a case: it has an owner until it is fixed,
keeps its emails together, and when fixed its one line of "what worked" becomes a sticky note on the next similar case.

## Data and storage

This demo has **no sign-in** (you type your name on the welcome screen) and saves everything in the visitor's browser
(localStorage), starting from the sample data, so anyone can try it without an account. That also means a teammate on
another computer does not see your changes: use **Download data** (in the "Data and help" menu) and have them use **Load data from a file**
(the file is checked first, and nothing is loaded if anything is missing). "Reset to sample data" starts over and asks for a name again.

To share one memory across a team, replace `src/lib/store.tsx` with calls to a shared API and database.
Nothing else changes: all the matching logic lives in `src/lib/memory.ts`. In production, tickets and emails would
flow in automatically from the team's ticketing system and inboxes, so nobody has to copy anything.

## Security notes

- All text people type is rendered by React as plain text; the app never injects HTML.
- Saved data is checked on load. If it is missing or damaged, the app falls back to the sample data.
- A loaded data file must be under 5 MB and pass the same checks; it replaces the browser's data only after you confirm.
- Text fields have length limits.
- No secrets, keys or personal data are in the repo.
