# Agent guidelines

## Engineering principles

- Solve the actual problem with the least and simplest correct code. Keep the diff focused, one purpose per PR, and remove complexity made obsolete by the change
- Introduce an abstraction or dependency only for a concrete benefit today. Prefer existing platform capabilities and local conventions
- Reach for slim and performant code in space and time. Choose data structures and algorithms for the expected volume; avoid repeated scans, redundant copies and unnecessary round trips
- Make control flow, data ownership and invariants easy to follow
- Preserve behavior and public contracts unless the task changes them. When the backend API ([mocogi](https://github.com/THK-ADV/mocogi)) changes, check roles, status codes and JSON formats against it and state the deployment order in the PR
- Never weaken a check, silence a diagnostic or discard a meaningful test to make a change pass

## Verification

Follow the prompt if it says how to verify. At least:

- `pnpm check` passes; `pnpm format` fixes the formatting
- If necessary, write and run tests. Keep a new test only if it catches a realistic regression which existing checks miss
- If necessary, click through the affected flow in a browser. `pnpm dev` targets production by default. For writes or unreleased backend changes, use a local backend with `BACKEND_URL_PREFIX=http://localhost:9000 pnpm dev`. Keep local overrides out of commits
- There is no test GitLab project: a local backend also writes to the production one. Edit only the module "Full Stack iOS Entwicklung mit Swift" (`6d7e31f7-0b9e-4162-be4e-89a977c0a9ed`) and treat everything else in GitLab as read-only
- Reread your diff for speculative abstractions, redundant state and repeated work. Report what you verified and what you could not
- Use semantic commit messages without agent co-author trailers
- PR titles are short plain English without a `feat:`-style prefix. PR descriptions have two sections: `## Summary` (what changed and why, as short bullet points) and `## Testing` (what you verified and what you could not)

## Code reviews

- GPT-6.3 Astra (`high`) and Claude Opus 5.6 (`high`) review in tandem: first in parallel and independently, then they discuss their findings, agree and report one joint result
- Unless the prompt says otherwise, get a review for changes to permissions or the backend API contract
- Only the lead implementation agent starts automatic reviews. For review-only requests, report findings without editing
- Report at most three consequential findings, each with evidence and a proposed fix. None is a valid result. Fix only confirmed findings within the scope of the change

## Frontend

- Before building or reworking a UI, research modern UX patterns for the task, e.g. how established products and design systems solve it today, and follow them. The patterns below and those already used in the app take precedence; if a researched pattern is clearly better, suggest changing them
- Reuse the components and behavior of the closest existing flow. Prefer shadcn components and Lucide icons, and ensure accessibility, dark mode support and responsive layouts
- For new protected pages, check `protectedRoutePrefixes` in `src/hooks.server.ts` and enforce the required permissions server-side

### Admin and dashboard UX

- Admin and dashboard pages share one UX language (reference: `src/routes/git/publication`):
  - Header: the navigation icon, `h1` and a one-line description; data components render inside a `svelte:boundary` whose pending and failed states keep the header
  - Status box: one bordered `bg-muted/25` section with a status icon, a headline stating the key number, one secondary fact and a refresh action. Show each number once; no extra stats rows or count badges. The box must add information of its own: omit it when everything it would show already follows from the rest of the page (e.g. the selected tab and the list)
  - Lists: a `Card` without a heading (the page header and status box already name the content; label the table via `aria-label`) and an optional left-aligned search (`sm:max-w-md`) above a table. Secondary columns appear from `md` and are shown inline below the title on smaller screens. Row actions are always visible icon-only ghost buttons (`size="icon"`, `size-8`) with a `title` tooltip and an `aria-label` naming the row
  - States are text-only outline badges in emerald (new, ok), sky (changed), amber (warning) or red (deleted, destructive), each with dark mode variants
  - Details open in a right side panel next to the list (as in `/my-modules`), full screen on small screens. Dialogs are for confirmations, settings and focused create or edit forms. Bulk actions live in a sticky bottom action bar

### Action feedback

- Confirm successful saves and updates on the triggering button instead of a success alert or toast. For buttons that remain visible, follow `src/routes/planning/schedule/semester-plan/feedback-button.svelte` for fixed-width, accessible pending and two-second success feedback
- Guard concurrent actions in code without dimming unrelated buttons. Keep errors inline

### Dialogs and side panels

- Dialog titles name the intended action as a statement, never a question: "2 Prüfungen zusammenführen", "Prüfung löschen", not "Prüfung löschen?". The primary button repeats that verb
- For dialogs beyond a title and a sentence, including confirmations, follow `src/routes/studyprogram/[poId]/exam-list/(components)/exam-list-settings.svelte` for layout, sections, rows and initial dialog focus. Side panels share its sections, rows and horizontal padding

### Settings and preferences

- Settings and preferences follow the shadcn settings pattern within the dialog layout above:
  - Placement: settings that apply to a whole page open from an outline "Einstellungen" button (`Settings2` icon) in the status box, which shows the current values as a one-line icon summary and marks the button with a red dot when a setting needs attention
  - Draft: edits go to a draft that "Speichern" applies and persists and "Abbrechen" discards
  - Categories: group related settings into one section and name it after everything it holds (e.g. "Prüfungsphasen und Anmeldezeiträume")
  - Rows: left the label and description, right the control, stacked below `sm`. Controls stay compact (`h-9`, selects about `w-52`, pickers about `w-60`), so they do not outweigh the label
  - Descriptions say what the setting determines, what it preselects, and which side effects a change has. Rows whose control depends on a selection (checkbox) show the dependent input only when selected, and report the impact below the label (counts of affected items, a red text when something is missing)

## Backend data

### Schemas

- Define a zod schema in `src/lib/schemas` for every type received from the backend REST API and derive the TypeScript type from it via `z.infer`; do not declare these types by hand
- Each domain has one module in `src/lib/schemas`: zod schemas, enum values, types inferred via `z.infer`, derived view types and small pure helpers for these types. Types that only belong to one component live next to it. There is no `src/lib/types` and no re-export shims

### Loading and mutating data

- Avoid fetching or aggregating unused data. Use backend filters and projections where appropriate, and filter already-loaded data locally
- Prefer colocated remote queries and commands (`*.remote.ts`) with targeted refresh over `load` and `invalidateAll`
- Use server loads for access checks, redirects, request-specific data, breadcrumbs or avoiding waterfalls
- A `svelte:boundary` with `pending` renders its fallback during SSR
