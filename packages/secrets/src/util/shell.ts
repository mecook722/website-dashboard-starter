import { spawnSync } from "node:child_process";

export interface ShellResult {
	readonly code: number;
	readonly stdout: string;
	readonly stderr: string;
}

export interface RunOpts {
	readonly input?: string;
	/** Pass stderr through to the terminal (e.g. for biometric auth prompts). */
	readonly passthroughStderr?: boolean;
}

export function run(cmd: string, args: readonly string[], opts?: RunOpts | string): ShellResult {
	// Accept legacy string form (input only) for backwards compatibility
	const normalized: RunOpts = typeof opts === "string" ? { input: opts } : (opts ?? {});
	const stderrMode = normalized.passthroughStderr ? "inherit" : "pipe";
	const res = spawnSync(cmd, args, {
		encoding: "utf8",
		input: normalized.input,
		stdio: ["pipe", "pipe", stderrMode],
	});
	return {
		code: res.status ?? 1,
		stdout: res.stdout?.toString() ?? "",
		stderr: normalized.passthroughStderr ? "" : (res.stderr?.toString() ?? ""),
	};
}

export function has(cmd: string): boolean {
	const res = spawnSync("sh", ["-c", `command -v ${cmd}`], { encoding: "utf8" });
	return res.status === 0;
}
