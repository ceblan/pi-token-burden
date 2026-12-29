# Token Budget Pipeline

End-to-end flow that turns the assembled pi system prompt into an inspectable token budget: from prompt capture, through section parsing and token estimation, to TUI rendering.

## Purpose

`pi-token-burden` shows a token-budget breakdown of the assembled pi system prompt so users can see where context-window capacity is spent.

## Architecture

Module dependency graph from the entry point through parsing and rendering.

```text
index.ts ──→ parser.ts ──→ types.ts
   │              │
   ├──→ report-view.ts ──→ utils.ts ──→ types.ts
   │
   └──→ roam.ts (also used by report-view.ts, skills.ts, skill-management-session.ts)
```

## Data flow

How a prompt becomes a rendered budget, step by step.

1. `src/index.ts` registers `/token-burden` and asks pi for the assembled prompt with `ctx.getSystemPrompt()`.
2. `src/parser.ts` parses the prompt into sections and estimates tokens with `gpt-tokenizer` using `o200k_base` ([[src/parser.ts#parseSystemPrompt]], [[src/parser.ts#estimateTokens]]).
3. `src/index.ts` augments parsed prompt data with `pi.getAllTools()` so tool definitions are included in the total budget.
4. `src/report-view.ts` renders the parsed data in `BudgetOverlay` using a TUI custom overlay.
5. `src/utils.ts` supports fuzzy filtering and proportional bar segments.

## Pi Roam

What changes when the extension runs in Pi Roam, inside the `carlos.piext` extension host of pi-roam-tui.

[[src/roam.ts#inRoam]] detects it by `PIEXT_AGENT_DIR`, which that host always sets. In pi nothing here applies.

- **Breakdown**: Roam names its prompt sections, and [[src/roam.ts#currentPromptSections]] replays them from the session. [[src/parser.ts#parsePromptSections]] groups the context files and the skills; every other section is a child of the base prompt. Nothing is detected by markers.
- **No wire capture**: Roam sends each hooked request body through the host, in every session, and a failed hook stops the request. The report does without it, so text that extensions append per turn is not counted.
- **Skills**: Disabled lives in pi's `settings.json`, which Roam does not read, so [[src/skill-management-session.ts#SkillManagementSession]] cycles only Enabled and Hidden. Roam watches the skill files, so saving does not reload the host. Home skills come from `~/.config/pi/skills`.
- **No editor**: `e` would open on the server, away from the user's terminal.

## Section boundary detection

How the parser locates each section when pi's system-prompt format changes between versions.

The parser keys on structural markers. pi >=1.0 renders skills as a wrapped structured section (`<skills>…</skills>`), so the legacy marker `\n\nThe following skills…` no longer matches the preamble sentence (it sits after `<skills>\n`, not a blank line). [[src/parser.ts#parseSystemPrompt]] therefore resolves the skills start via [[src/parser.ts#findSkillsSectionStart]] (wrapped `<skills>` marker first, legacy preamble fallback) and the end via `findSkillsSectionEnd` (closing `</skills>`, then legacy `<available_skills>` tail). Metadata detection also accepts the `<cwd>` section, since newer prompts may omit the `Current date:` footer.

Failure mode this guards against: if neither skills marker matched, the Context files section extended to the end of the prompt, the whole skills XML block was misreported as "Context wrapper / overhead", and the Skills section showed 0%.

## File map

Project files and their roles in the pipeline.

| Path                            | Purpose                                                                                                                      |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts`                  | Extension entry: registers `/token-burden`                                                                                   |
| `src/parser.ts`                 | Parses system prompt into sections; token estimation ([[src/parser.ts#parseSystemPrompt]], [[src/parser.ts#estimateTokens]]) |
| `src/report-view.ts`            | Stateful TUI overlay (`BudgetOverlay`): keyboard handling, drill-downs, editor handoff                                       |
| `src/utils.ts`                  | `fuzzyFilter()` search and `buildBarSegments()` bar chart ([[src/utils.ts#fuzzyFilter]], [[src/utils.ts#buildBarSegments]])  |
| `src/types.ts`                  | Shared types: `ParsedPrompt`, `PromptSection`, `TableItem`                                                                   |
| `src/enums.ts`                  | `DisableMode` enum for skill states                                                                                          |
| `src/skills.ts`                 | Filesystem skill discovery matching pi scan order ([[src/skills.ts#scanSkillDir]], [[src/skills.ts#loadAllSkills]])          |
| `src/skills-persistence.ts`     | Settings / frontmatter persistence for skill toggles (compat re-exports from skill-visibility-store)                         |
| `src/skill-visibility-store.ts` | Atomic writes, snapshot isolation, shape validation, and guarded applyChanges ([[architecture/skill-visibility-store]])      |
| `src/roam.ts`                   | Pi Roam detection and its named prompt sections ([[architecture/token-budget-pipeline#Token Budget Pipeline#Pi Roam]])       |
| `src/*.test.ts`                 | Colocated unit tests (180 tests, 13 files)                                                                                   |
| `src/e2e/tmux-harness.ts`       | Tmux automation for e2e TUI tests ([[src/e2e/tmux-harness.ts#TmuxHarness]])                                                  |
| `src/e2e/*.test.ts`             | E2e TUI tests (3 files)                                                                                                      |
| `vitest.config.e2e.ts`          | Vitest config for e2e tests (30s timeout)                                                                                    |
| `CHANGELOG.md`                  | Auto-generated changelog (do not edit manually)                                                                              |
| `scripts/`                      | Shell scripts (`check.sh`, `fix.sh`)                                                                                         |
| `docs/plans/`                   | Implementation plans                                                                                                         |

## Utilities

Reusable helper functions exposed by the extension.

| Need                         | Use                  | Location                          |
| ---------------------------- | -------------------- | --------------------------------- |
| Fuzzy-match filter items     | `fuzzyFilter()`      | [[src/utils.ts#fuzzyFilter]]      |
| Proportional bar segments    | `buildBarSegments()` | [[src/utils.ts#buildBarSegments]] |
| BPE token count (o200k_base) | `estimateTokens()`   | [[src/parser.ts#estimateTokens]]  |

## Verification

How to confirm the pipeline still works after changes.

- Unit tests: `pnpm run test`.
- E2e TUI tests: `pnpm run test:e2e`.
- Full gate: `pnpm run check`.
- Manual extension test: `pi -e ./src/index.ts`, then run `/token-burden`.
