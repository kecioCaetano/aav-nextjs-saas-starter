# Create branch `ref/proj-patterns-web`

## Context
You want a new branch for the next refactor. The working tree is on `main`, level with `origin/main` (`f970362`), and no `ref/proj-patterns-web` exists locally or among the tracked remote branches.

## Step
```bash
git switch -c ref/proj-patterns-web main
```
Local only: no push, no commit. This plan file stays untracked in `docs/plans/`.

## Verification
`git status -sb` shows `## ref/proj-patterns-web`.
