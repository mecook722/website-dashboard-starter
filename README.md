# Website & Dashboard Starter

Our starting point for every website, dashboard or app. It's built on [dpcleitao/ai_starter_repo](https://github.com/dpcleitao/ai_starter_repo) (MIT), with our own kickoff, pre-launch and launch process added.

## Start a new project

Projects start on your own computer, so you see every change in your browser straight away. GitHub and the hosting accounts come later, when it's ready to publish.

### Once per Mac

1. Install the **Claude desktop app** and sign in.
2. That's it. Claude installs the developer tools it needs (it asks first). If a project needs a database (a dashboard, app, or site with editable content), Claude will ask you to install **Docker Desktop** from docker.com.

### For each project

1. **Get the starter.** On this repo's GitHub page, click **Code → Download ZIP**. Unzip it, move the folder to where you keep projects, and rename it after the project (for example `client-website`).
2. **Open it in Claude.** In the Claude desktop app, start a new Code session and choose that folder.
3. **Say "start a new project"** (or type `/project-kickoff`). Claude asks a few questions: the name, what kind of project it is (simple website, website with editable content, dashboard or app, AI app), the pages, and the design. Most answers can be "default".
4. **Look at it.** Claude sets the project up, removes what it doesn't need, and gives you a link (http://localhost:3000) to open in your browser. It updates as Claude works.
5. **Build it together.** Ask for changes and review them in the browser. Claude saves a checkpoint after each round you're happy with.
6. **Save to GitHub** whenever you want a backup or to share the code: just say "save to GitHub". The first time, Claude will ask you to sign in to GitHub once.
7. **Go live.** When you're ready to publish, type `/go-live`. Claude asks about the domain, email, analytics and accounts, then sets up Doppler, Railway, PostHog, Resend and Cloudflare, puts a staging site up and runs `/pre-launch-check`. Never paste keys into the chat; Claude shows you where they go in Doppler.
8. **Launch.** Follow `docs/LAUNCH-PLAN.md`, then run `/launch-check` on the live domain.

Every session reads `PROJECT.md`, so nothing is set up twice. If you skip step 3, Claude runs the kickoff anyway: [`CLAUDE.md`](CLAUDE.md#project-lifecycle-start-local-then-go-live) tells it to start there whenever `PROJECT.md` is missing.

Technical notes for developers are in the [`docs/`](docs/) folder.
