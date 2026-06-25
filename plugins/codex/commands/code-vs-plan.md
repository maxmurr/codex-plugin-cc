---
description: Run a Codex review of code changes against the plan to surface deviations
argument-hint: '--plan <path> [--wait|--background] [--base <ref>] [--scope auto|working-tree|branch] [focus ...]'
disable-model-invocation: true
allowed-tools: Read, Glob, Grep, Write, Bash(node:*), Bash(git:*), AskUserQuestion
---

Run a Codex review of the current code changes against the implementation plan, through the shared plugin runtime.
Position it as a deviation review: where does the code diverge from, omit, exceed, or only partially deliver the plan, and are those deviations justified.

Raw slash-command arguments:
`$ARGUMENTS`

Core constraint:
- This command is review-only.
- Do not fix issues, apply patches, or suggest that you are about to make changes.
- Your only job is to run the review and return Codex's output verbatim to the user.
- Keep the framing on plan adherence: missing, extra, divergent, and partial work, and whether each deviation is defensible.

Resolving the plan:
- The companion needs the plan as a file, passed with `--plan <path>`.
- If the user already passed `--plan <path>`, use it unchanged.
- Otherwise resolve the plan from this session in priority order:
  1. The most recent plan produced by Plan Mode / `ExitPlanMode` in this session.
  2. Otherwise, the latest substantial plan the user wrote or pasted in the conversation.
  3. If neither exists, stop and tell the user: "No plan found in this session. Pass a path: `/codex:code-vs-plan --plan <plan-path>`." Do not invent a plan and do not auto-pick a repo file.
- When resolving from the session, synthesize the current state of the plan, then use the `Write` tool to save it to a temporary file in your scratchpad directory, and pass that path with `--plan`.
- Always tell the user which plan file path was reviewed.

Execution mode rules:
- If the raw arguments include `--wait`, do not ask. Run in the foreground.
- If the raw arguments include `--background`, do not ask. Run in a Claude background task.
- Otherwise, estimate the review size before asking:
  - For working-tree review, start with `git status --short --untracked-files=all`.
  - For working-tree review, also inspect both `git diff --shortstat --cached` and `git diff --shortstat`.
  - For base-branch review, use `git diff --shortstat <base>...HEAD`.
  - Treat untracked files or directories as reviewable work even when `git diff --shortstat` is empty.
  - Only conclude there is nothing to review when the relevant scope is actually empty.
  - Recommend waiting only when the scoped review is clearly tiny, roughly 1-2 files total and no sign of a broader directory-sized change.
  - In every other case, including unclear size, recommend background.
  - When in doubt, run the review instead of declaring that there is nothing to review.
- Then use `AskUserQuestion` exactly once with two options, putting the recommended option first and suffixing its label with `(Recommended)`:
  - `Wait for results`
  - `Run in background`

Argument handling:
- Preserve the user's arguments exactly, including `--base`, `--scope`, and focus text.
- Do not strip `--wait` or `--background` yourself.
- Do not weaken the deviation framing or rewrite the user's focus text.
- It uses the same code review target selection as `/codex:review`: working-tree review, branch review, and `--base <ref>`.
- It does not support `--scope staged` or `--scope unstaged`.

Foreground flow:
- Run, ensuring `--plan <path>` is present (resolved above):
```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/codex-companion.mjs" code-vs-plan $ARGUMENTS
```
- Return the command stdout verbatim, exactly as-is.
- Do not paraphrase, summarize, or add commentary before or after it.
- Do not fix any issues mentioned in the review output.

Background flow:
- Launch the review with `Bash` in the background:
```typescript
Bash({
  command: `node "${CLAUDE_PLUGIN_ROOT}/scripts/codex-companion.mjs" code-vs-plan $ARGUMENTS`,
  description: "Codex code-vs-plan review",
  run_in_background: true
})
```
- Do not call `BashOutput` or wait for completion in this turn.
- After launching the command, tell the user: "Codex code-vs-plan review started in the background. Check `/codex:status` for progress."
