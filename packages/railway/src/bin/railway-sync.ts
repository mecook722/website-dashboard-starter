#!/usr/bin/env bun
import { formatPlan, runSync } from "../sync";

async function main(): Promise<number> {
	const [, , cmd = "sync", ...rest] = process.argv;
	const apply = rest.includes("--apply");
	const removeUnmanaged = rest.includes("--remove-unmanaged");

	const token = process.env.RAILWAY_API_TOKEN;
	if (!token) {
		console.error("RAILWAY_API_TOKEN is required.");
		console.error("Create one at https://railway.com/account/tokens and export it:");
		console.error(
			"  export RAILWAY_API_TOKEN=…   # or: doppler secrets get RAILWAY_API_TOKEN --plain",
		);
		return 1;
	}

	if (cmd !== "sync" && cmd !== "drift") {
		console.error("usage: railway-sync <sync|drift> [--apply] [--remove-unmanaged]");
		return 1;
	}

	const plan = await runSync({ apply, removeUnmanaged, token });
	console.log(formatPlan(plan));
	if (!apply) {
		console.log("");
		console.log("Dry-run only. Re-run with --apply to write changes.");
	}
	return 0;
}

main()
	.then((code) => process.exit(code))
	.catch((err) => {
		console.error(err);
		process.exit(1);
	});
