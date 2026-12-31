# Pin `tsx` and fix the examples in `.claude/rules/web/hooks.md`

## 1. Context

1.1. An audit found that the codebase already complies with `web/hooks.md`; nothing below is needed for compliance. It found two separate problems, and the user chose to fix both.

1.2. `db:setup` and `db:seed` run `npx tsx`, but `tsx` is not a declared dependency and has no local binary. `npx` may therefore download an unpinned version, which bypasses the repo's exact-version policy.

1.3. The JSON examples in `web/hooks.md` do not work if copied:
   1.3.1. `command` sits beside `matcher` instead of inside a nested `hooks` list with `type: "command"`.
   1.3.2. They read `$FILE_PATH`, which the hooks documentation does not mention. The path arrives as JSON on stdin, in `tool_input.file_path`.
   1.3.3. Failures exit with 1, which Claude Code treats as non-blocking. Only exit code 2 passes stderr to Claude.
   1.3.4. The "Ordering" section implies a sequence, but matching hooks run in parallel.

1.4. No hook is configured by this plan; `.claude/settings.json` stays as it is.

## 2. Pin `tsx`

2.1. Run `pnpm add -D tsx@4.23.16`. This is the version already in `pnpm-lock.yaml` as a transitive dependency, so the lockfile change stays small.

2.2. In `package.json`, change `npx tsx` to `tsx` in `db:setup` and `db:seed`.

2.3. No new test: `tests/security-style.test.mjs:229` already rejects version ranges in `devDependencies`.

## 3. Fix the examples in `.claude/rules/web/hooks.md`

3.1. Add a short note before the first example: the path comes from stdin, exit code 2 with stderr reports a failure to Claude, and the examples need `jq`.

3.2. Rewrite every example in the working shape. The lint example becomes:

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": "f=$(jq -r '.tool_input.file_path'); case \"$f\" in *.js|*.jsx|*.mjs|*.ts|*.tsx) pnpm eslint --fix \"$f\" >&2 || exit 2;; esac"
          }
        ]
      }
    ]
  }
}
```

3.3. Changes specific to each example:
   3.3.1. **Format and CSS lint:** same pattern with matching file extensions, plus a note that they apply only when the project has Prettier or Stylelint. This repo has neither.
   3.3.2. **Type check:** keep the existing flags and `timeout`, run only for `.ts` and `.tsx`, and send output to stderr with exit code 2.
   3.3.3. **File size guard:** keep the inline Node script, ignore a trailing newline when counting (800 lines currently count as 801), and drop the final `console.log(d)`, which echoes the input back as hook output.
   3.3.4. **Build on Stop:** no `matcher`. Exit early when `stop_hook_active` is true, so a failing build cannot keep Claude in a loop. Replace "at session end" with "each time Claude finishes responding". Confirm the field name in the hooks documentation first.

3.4. Drop the `description` fields, which the documentation does not list for these entries. The section headings already say what each hook does.

3.5. Ordering: keep the list, and add that hooks run in parallel, so ordered steps must go in one script.

## 4. Out of scope

4.1. `common/hooks.md` also says Stop runs "when session ends". It was not part of the choice, so it stays unchanged.

4.2. `npx` examples in `.claude/skills/` and `.github/mcp.json` stay unchanged.

## 5. Verification

5.1. `pnpm exec tsx --version` reports 4.23.16, and `git diff pnpm-lock.yaml` shows no unrelated upgrades.

5.2. Run a trivial script through `tsx`. Do not run `db:setup` or `db:seed`: `.env` points at a remote database, and seeding creates products in Stripe.

5.3. Parse every JSON block in `web/hooks.md`, then run each command from the scratchpad with sample stdin:
   5.3.1. ESLint: a clean file exits 0, a scratch file with a lint error exits 2 with the error on stderr, and a `.md` path exits 0 without running ESLint. Delete the scratch file afterwards.
   5.3.2. Size guard: 800 lines with a trailing newline passes, 801 lines exits 2.
   5.3.3. Type check: exits 0 on the current code.
   5.3.4. Stop: `{"stop_hook_active": true}` exits 0 without building.
   5.3.5. Prettier and Stylelint: check only the JSON and shell syntax, because neither tool is installed.

5.4. `pnpm lint`, `pnpm test` and `pnpm build` pass.
