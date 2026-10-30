# Updating From the Starter

This repo follows a **clone-and-detach** model: you clone it, run `bun run init` to rename it to
your project, and then it's _yours_. There is no fork relationship and no automatic update channel.
That's deliberate — you own your code and never get surprise upstream merges.

The trade-off: when the starter improves (a security fix, a corrected provider boundary, a new
guard), you don't get it for free. This document is the bridge. It explains how a detached repo —
and ideally its coding agent — can review what changed upstream and adopt only the changes that
make sense for an already-customized codebase.

## The two files

| File | Audience | Purpose |
|---|---|---|
| [`CHANGELOG.md`](../CHANGELOG.md) | Humans | Readable history with an **Adopt** note per change. |
| [`changelog/manifest.json`](../changelog/manifest.json) | Agents | Same entries, structured for deterministic diff/apply. Schema: [`changelog/manifest.schema.json`](../changelog/manifest.schema.json). |

Both share a stable `changelog-id` per entry. `bun run changelog:check` (run in `check:ci`)
guarantees they stay in lockstep, so an agent can trust the manifest as a faithful mirror of the
prose.

## Manifest entry shape

```jsonc
{
  "id": "admin-auth-guard",          // stable kebab-case slug; also a <!-- changelog-id --> marker in CHANGELOG.md
  "date": "2026-06-19",              // YYYY-MM-DD
  "version": "Unreleased",           // semver once released
  "type": "added",                   // added | changed | deprecated | removed | fixed | security
  "area": "auth",                    // subsystem touched
  "title": "...",
  "description": "...",
  "adopt": {
    "applicable": true,              // is this relevant to detached repos at all?
    "automatic": false,             // can an agent apply it mechanically, no human judgment?
    "recommendation": "recommended", // required | recommended | optional | skip
    "action": "How to adopt it.",   // concrete instructions for a downstream agent
    "files": ["..."],               // starter paths touched — where to look downstream
    "risk": "low"                    // none | low | medium | high
  },
  "refs": { "pr": 12, "commit": "abc123", "decision": 7 }
}
```

Triage at a glance:

- `recommendation: "required"` — security or correctness fix; adopt unless you've deliberately
  diverged.
- `recommendation: "recommended"` — a real improvement most repos want.
- `recommendation: "optional"` — nice to have or situational.
- `recommendation: "skip"` — informational; no action.
- `applicable: false` — does not apply to detached repos (e.g. starter-internal docs).

## Adoption protocol (for an agent)

1. **Point at the upstream changelog.** Either add the starter as a remote and fetch it, or just
   read the raw files from GitHub:

   ```bash
   git remote add starter https://github.com/dpcleitao/ai_starter_repo.git
   git fetch starter --no-tags
   git show starter/main:changelog/manifest.json > /tmp/starter-manifest.json
   git show starter/main:CHANGELOG.md > /tmp/starter-changelog.md
   ```

2. **Find what's new since you last synced.** Track your position in
   [`.starter-sync.json`](#tracking-what-youve-adopted) at the repo root. New entries are those whose
   `id` is not in your `adopted` list (date is a secondary sort key, not the cursor — ids are the
   source of truth so out-of-order backports still get noticed).

3. **For each new entry, decide:**
   - `applicable: false` → record as reviewed, skip.
   - `automatic: true` and `risk: none|low` → apply `action` directly, then run the repo's quality
     gates (`bun run type-check && bun run test && bun run check:ci`).
   - otherwise → treat `action` as a proposal. Read the named `files` in _this_ repo, check whether
     you've customized that area, and adapt rather than blindly overwrite. Surface anything you
     wouldn't apply cleanly for a human to confirm.

4. **Respect local divergence.** Detached repos customize. If an entry touches a file you've heavily
   changed, prefer a targeted, reviewed edit over a wholesale copy. The `files` list is a map, not a
   patch.

5. **Run the gates and record what you adopted** (next section).

### Tracking what you've adopted

Keep a small marker at the repo root so the next sync knows where to start. This file is _yours_ and
is not provided by the starter:

```jsonc
// .starter-sync.json
{
  "starterRepo": "https://github.com/dpcleitao/ai_starter_repo",
  "lastReviewed": "2026-06-19",
  "adopted": ["changelog-mechanism"],
  "skipped": [
    { "id": "hardening-plan-doc", "reason": "starter-internal reference doc" }
  ]
}
```

### A prompt you can hand an agent

> Read `https://github.com/dpcleitao/ai_starter_repo/raw/main/changelog/manifest.json`. Compare its
> entry ids against the `adopted` and `skipped` lists in my `.starter-sync.json`. For every entry I
> haven't reviewed, follow the protocol in `docs/updating-from-starter.md`: apply the `automatic`,
> low-risk ones directly; for the rest, inspect the named files in my repo, tell me what you'd
> change and why, and wait for my go-ahead. Run `bun run type-check && bun run test && bun run
> check:ci` after any change. Update `.starter-sync.json` with what you adopted or skipped.

## Maintainers: adding an entry

When you make a change worth surfacing to detached repos:

1. Add a bullet under `## [Unreleased]` in `CHANGELOG.md` with a `<!-- changelog-id: your-id -->`
   marker and an **Adopt** line.
2. Add the matching object to `changelog/manifest.json` (`adopt` fields + `refs`).
3. Run `bun run changelog:check` — it fails if the two drift or the manifest is malformed.

Keep ids stable forever; downstream repos key off them.
