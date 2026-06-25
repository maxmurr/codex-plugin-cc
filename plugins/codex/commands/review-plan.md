---
description: Run an adversarial Codex review of an implementation plan before coding
argument-hint: '[plan-path] [--wait|--background] [focus ...]'
disable-model-invocation: true
allowed-tools: Read, Glob, Grep, Write, Bash(node:*), Bash(git:*)
---

Run an adversarial Codex review of an implementation plan through the shared plugin runtime.
Position it as a challenge review that questions whether the plan is the right one, before any code is written.

Raw slash-command arguments:
`$ARGUMENTS`

Core constraint:
- This command is review-only.
- Do not fix the plan, edit files, or suggest that you are about to make changes.
- Your only job is to run the review and return Codex's output verbatim to the user.
- Keep the framing focused on missing steps, wrong approaches, unhandled cases, risky assumptions, sequencing, scope, and testability.

Resolving the plan to review:
- The companion always reviews a plan file, so first determine the plan path.
- If the first non-flag argument is a path to an existing file, treat it as the plan path and pass it through unchanged.
- Otherwise there is no path, so resolve the plan from this session in priority order:
  1. The most recent plan produced by Plan Mode / `ExitPlanMode` in this session.
  2. Otherwise, the latest substantial plan the user wrote or pasted in the conversation.
  3. If neither exists, stop and tell the user: "No plan found in this session. Pass a path: `/codex:review-plan <plan-path>`." Do not invent a plan and do not auto-pick a repo file.
- When resolving from the session, synthesize the current state of the plan (fold in any refinements made after the original plan), then use the `Write` tool to save it to a temporary file in your scratchpad directory (for example `codex-review-plan.md`).
- Always tell the user which plan file path was reviewed so they can open it.

Execution mode rules:
- A plan is a single small file, so default to running in the foreground (wait for results).
- If the raw arguments include `--background`, run in a Claude background task instead.
- Do not use `AskUserQuestion`; there is no diff to size.

Argument handling:
- Preserve the user's focus text exactly. Do not weaken the adversarial framing.
- The plan path is positional, or may be passed as `--plan <path>`.
- Pass any focus text after the path straight through to the companion.

Foreground flow:
- Run, substituting the resolved plan path for `<plan-path>`:
```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/codex-companion.mjs" review-plan "<plan-path>" $ARGUMENTS
```
- If the plan came from a path already present in `$ARGUMENTS`, just run `review-plan "$ARGUMENTS"` without duplicating the path.
- Return the command stdout verbatim, exactly as-is.
- Do not paraphrase, summarize, or add commentary before or after it.
- Do not fix any issues mentioned in the review output.

Background flow:
- Launch the review with `Bash` in the background:
```typescript
Bash({
  command: `node "${CLAUDE_PLUGIN_ROOT}/scripts/codex-companion.mjs" review-plan "<plan-path>" <focus>`,
  description: "Codex plan review",
  run_in_background: true
})
```
- Do not call `BashOutput` or wait for completion in this turn.
- After launching the command, tell the user: "Codex plan review started in the background. Check `/codex:status` for progress."
