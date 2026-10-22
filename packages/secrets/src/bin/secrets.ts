#!/usr/bin/env bun
import { auditCmd } from "../commands/audit";
import { bootstrapDopplerCmd } from "../commands/bootstrap-doppler";
import { declareCmd } from "../commands/declare";
import { generateCmd } from "../commands/generate";
import { pullCmd } from "../commands/pull";
import { pushCmd } from "../commands/push";
import { railwayPlanCmd } from "../commands/railway-plan";
import { switchCmd } from "../commands/switch";

type CommandFn = (argv: string[]) => Promise<number>;

const commands: Record<string, CommandFn> = {
	declare: declareCmd,
	audit: auditCmd,
	generate: generateCmd,
	pull: pullCmd,
	push: pushCmd,
	switch: switchCmd,
	"bootstrap-doppler": bootstrapDopplerCmd,
	"railway-plan": railwayPlanCmd,
};

async function main(): Promise<void> {
	const [, , name, ...rest] = process.argv;
	if (!name || !(name in commands)) {
		const known = Object.keys(commands).join(", ");
		console.error(`usage: secrets <${known}> [...args]`);
		process.exit(1);
	}
	const cmd = commands[name];
	if (!cmd) {
		console.error(`unknown command: ${name}`);
		process.exit(1);
	}
	const code = await cmd(rest);
	process.exit(code);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
