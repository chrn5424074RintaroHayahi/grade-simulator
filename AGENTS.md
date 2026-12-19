<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Product rules

## Product goal
This repository implements "あと何点？ ― 単位・評定シミュレーター".
The core value is to show, from syllabus-based grading rules and current scores, how many points are still required for passing or a target grade and what final grade is projected under an explicit score assumption.

## Correctness rules
- Never invent a pass probability.
- Grade projections must be derived only from user-entered grading thresholds, confirmed scores, configured weights, and the explicit predicted rate for ungraded work.
- Distinguish confirmed/current scores from projected/future scores in the UI.
- Treat ungraded evaluation items as remaining work.
- Reject or warn about invalid inputs such as earned score greater than the item's weight or grade thresholds in an invalid order.
- If syllabus information is later extracted automatically, never use it for calculations until the user has reviewed and confirmed it.

## TypeScript and implementation
- Keep TypeScript strict mode enabled.
- Avoid `any` unless there is a documented reason.
- Keep calculation logic deterministic and separate from presentation as the project grows.
- Prefer small changes that preserve the current vertical slice.
- Do not add unrelated features.

## Verification
After changing calculation logic:
1. Run lint/type checks where available.
2. Verify at least these representative cases:
   - Current score 42, pass threshold 60, remaining 40 -> 18 points needed, 45% of remaining.
   - Already above a threshold -> 0 additional points needed.
   - Earned score greater than configured weight -> input error.
   - Grade thresholds must satisfy C <= B <= A <= S.
3. Confirm the production deployment still loads after pushing.

## Security and data
- Never commit secrets or service keys.
- Use environment variables for future Supabase/Vercel secrets.
- Current persistence uses browser localStorage; do not describe it as server-side persistence.

## Credit requirements
- Keep score-only grade projections separate from mandatory non-score conditions.
- Never treat missing or unconfirmed requirements as satisfied; show a warning for unmet conditions.
- Preserve saved courses without requirements when loading older localStorage data.
- Run `npm test` after changing `lib/grade.ts`; keep regression cases for both scoring and mandatory conditions.

## Review order and acceptance criteria
- Agree on a small vertical slice and acceptance examples before editing; review the plan with the developer.
- Show required remaining score rate only for reachable targets; use explicit achieved, unreachable, or invalid states instead of dividing by zero. Do not interpret required rates as probabilities.
- Review order is invalid input, unreachable score, unmet condition, unknown condition, remaining score, achieved. It is a review aid, not a prediction of success or study time.
- Run `npm run check` (lint, unit tests, and production build) before release when available; inspect the actual results and verify the public URL without authentication. Do not describe missing execution as passed.
- Preserve previous localStorage schema and saved data; obtain feedback from the actual target user before adding optional features.
