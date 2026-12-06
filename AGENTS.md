<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Linting

The `lint` script runs ESLint, then Oxlint with the strict rule set in
`tools/oxlint/strict.ts`, which `oxlint.config.ts` loads. Run it after
changing code and fix each finding in the code: do not disable a rule, add an
ignore, or add a cast to make it pass. The set is stricter than a usual React
setup: no `as` casts, `any` or `console`; named imports, not `import * as`;
return types on exports; braces on every `if`; explicit conditions
(`value !== null`, not `value`). Some rules read types, so fix type errors
first. `oxlint.config.ts` turns off the rules the starter files and
`src/components/ui/` break as shipped: add nothing to those lists. Oxlint
skips the files Lovable Cloud and Lovable Auth generate under
`src/integrations/`. Both tools skip the Lovable Emails files
(`src/routes/lovable/email/`, `src/routes/email/unsubscribe.ts`,
`src/lib/email-templates/`), the AI Gateway declaration files
(`src/generated/ai-gateway/models.d.ts`, `models.d.cts`), companion apps
(`expo/`, `mobile/`, `desktop/`), `.lovable/` and agent tooling folders.
The script reports ESLint errors only;
formatting is a warning, which `bunx eslint .` shows and `bunx eslint --fix .`
applies. Oxlint runs only after ESLint passes. When Lovable reports a `lint`
build error, that is this script failing after your last edit. The rules
belong to this project, so change one only when the user asks for a different
standard. Only Oxlint loads `tools/oxlint/`, `@cloudflare/oxlint-config`,
`@oxlint/plugins` and `oxlint-tsgolint`, so keep them even when a tool reports
them unused.


## Planner architecture
- Keep signed-in screens under `src/routes/_authenticated/` and the shared header/nav in `Shell` around its outlet; one guard owns session validation.
- Keep calendar math and scheduling in `src/lib/schedule.ts`, date math in `dates.ts`, and Arabic presentation in `format.ts`; AI only parses free text.
- Keep Cloud reads and mutations in `src/lib/data.ts` with Query invalidation so all planner screens reflect the same persisted rows.
- Keep goal-linked completion atomic via the database trigger and manual advancement via `advance_goal_step`; do not also increment on the client.
- Apply reviewed schedule moves through `apply_schedule_plan` so a partial save cannot leave half a plan.
- Use `@lovable.dev/ai-gateway` only from `parse-text.server.ts`, called through an authenticated server function; never create an Edge Function on this stack.
- Keep filter, calendar view and selected day in typed route search state so navigation and reload preserve the screen.
- Use semantic oklch tokens and the uploaded Thmanyah font faces in `src/styles.css`; date/time entry uses `ArabicInput` to avoid platform Latin-digit controls.
- Keep browser storage limited to auth-managed sessions and the returning-visitor hint; all profile preferences and planner data persist in Cloud.
- Keep app-authored gendered copy in `addressText` via `useAddress`; never transform user content, so names and task titles stay verbatim.
- Keep account name and address tone in the owner-only profile; email signup passes them to the profile trigger and Google users can edit them in profile settings.
- Save availability only with the proposal action, show review after the save succeeds, and disable approval during saves to prevent stale plans.
- Use manifest-only installability and icons derived from the brand favicon; no offline cache or service worker without an explicit offline requirement.
- Goal tasks with `week_anytime` stay out of day scheduling (`usePlanner().weekly`) and show as a week mark in the calendar; goal steps are the named `stage_names`, one step each.
