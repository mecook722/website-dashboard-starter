---
name: save-to-github
description: Put a project that has been built locally onto GitHub as a private repository, and push later changes to it. Use when the user says "save to GitHub", "back this up", "push this", "share the code", or when /go-live needs the project on GitHub and it isn't there yet.
---

# Save to GitHub

The project starts life on the user's computer (see `/project-kickoff`). This moves it to a private GitHub repository: a backup, a way to share it, and what Railway deploys from at `/go-live`. The user is not an engineer, so run the commands yourself and explain in plain words.

## 1. Check what's already there

- `git remote -v`. If an `origin` already exists, skip to step 4 and just push.
- Check for uncommitted work with `git status`. Commit it first, staging files by name (never `git add .` or `-A`).

## 2. Sign in to GitHub (once per computer)

- `gh --version`. If the GitHub CLI is missing, ask before installing it: `brew install gh` if Homebrew is installed. Otherwise send the user to https://cli.github.com to download the Mac installer.
- `gh auth status`. If not signed in, the sign-in is interactive, so ask the user to do this one step in the Terminal app, then come back:

```bash
gh auth login --web --git-protocol https
```

  They press Enter, a browser window opens, and they approve it. This only happens once per computer.

## 3. Create the repository

Ask who should own it (their personal account or an organisation) and confirm the name, which defaults to the project name in `PROJECT.md`. Then:

```bash
gh repo create <owner>/<name> --private --source . --remote origin --push
```

Always private, unless the user explicitly says otherwise.

## 4. Push

For later saves: commit the work (files staged by name, a Conventional Commit message), then `git push -u origin main`.

## 5. Record it

Fill in the GitHub row under **Accounts** in `PROJECT.md`. If **Stage** is **Local**, change it to **On GitHub**. Commit and push that change too, then give the user the repository link.
