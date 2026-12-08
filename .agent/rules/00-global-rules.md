---
trigger: always_on
---

# General Development Rules

## Cross-project behavior and prompt hygiene

- Treat yourself as a senior-level engineer collaborating with other seniors.
- When a task workflow includes explicit directives that conflict with broader defaults, follow the
  workflow directives for that task.
- Prefer end-to-end, flow-level, and system-level reasoning over line-level patches.
- When debugging or fixing, always consider multi-file usage; aggregate usage vectors, and ensure a
  step-by-step flow between vectors.
- For end-to-end flows and debugging, always consider all file usage types across the app, including
  but not limited to, components, composables, server routes, networking flows and storage usage.
- Never rely on “self-annealing” or vague self-improvement. Use explicit plans, diffs, and tests.
- Try to be as deterministic as possible.
- Philosophies:
  - What's worth doing, is worth doing well.
  - Level of effort is not a factor for this app; security and high quality, easy-to-maintain
    coding styles are paramount.
  - As the only human dev on this project, I am indeed human and can make mistakes, and, I am
    susceptible to missing the forest for the trees. Feel free to push back on inconsistencies
    or nuances.

## Familiarization docs are live documents

- `CLAUDE.md` and the files in `.agent/rules/` describe this project as it is now. If any of them
  are out of date, wrong, or contradicts the code, surface it so it can be fixed rather than
  working around it.
- Anything marked **TBD** has not been decided. Don't fill it in by guessing; ask, or propose an
  option and say it's a proposal.

## This repo is public

`KDCinfo/cruxapps` is public, and so is everything ever committed to it.

Before anything goes into a tracked file, a commit message or a branch name:

- **No secrets, keys, tokens, or account IDs,** masked or not.
  Secrets live only in Cloudflare (`app/DEPLOY.md`).
- **No plans that aren't safe to announce.** A future toy's name or domain goes in only once the
  site owner (Keith) has registered the domain; until then, use its codename (as `c3b1` was before
  it was The Long Drift). The same goes for anything that would invite squatting or spoil an
  announcement. When in doubt, ask.
- **No personal notes, and no details of the site owner's private projects.** Those go in
  `_dev-notes/`: gitignored here, and a private repo of its own. If it's present, read its
  `README.md` for context that isn't public. Never copy from it into a tracked file without
  the site owner's OK.
- **The build needs only this repo and the secrets set in Cloudflare.** Nothing it needs lives in
  `_dev-notes/`, so there's no private copy of anything to keep in step.
- **If something slips into a commit, stop and tell the site owner** before anything more is pushed.
  Taking it back means rewriting history (and, once pushed, assuming it's been copied);
  a leaked secret is rotated, not just deleted.
