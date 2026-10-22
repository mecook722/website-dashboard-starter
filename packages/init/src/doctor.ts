export interface ArchInfo {
	/** The arch Node/Bun reports for itself (`process.arch`), e.g. "x64" | "arm64". */
	readonly nodeArch: string;
	/** The hardware arch (`uname -m`), e.g. "x86_64" | "arm64" | "aarch64". */
	readonly hardwareArch: string;
}

export interface ArchAdvisory {
	/** True when the JS runtime is running under Rosetta (x64 on arm64 hardware). */
	readonly rosetta: boolean;
	/** A human-readable advisory when something is off, otherwise null. */
	readonly message: string | null;
}

function normalize(arch: string): string {
	const a = arch.trim();
	if (a === "x86_64") return "x64";
	if (a === "aarch64") return "arm64";
	return a;
}

/**
 * Detect the Rosetta toolchain trap: when Node/Bun runs as x64 on arm64 hardware,
 * native-module commands (Vitest, Next, Playwright) demand x64 platform binaries
 * (e.g. Rollup) that an arm64 `bun install` never fetched. The usual cause is
 * wrapping commands in an x64 secret-manager CLI (`doppler run` / `op run`), which
 * drops the whole subtree into Rosetta.
 */
export function archAdvisory({ nodeArch, hardwareArch }: ArchInfo): ArchAdvisory {
	const rosetta = normalize(hardwareArch) === "arm64" && normalize(nodeArch) === "x64";
	if (!rosetta) return { rosetta: false, message: null };
	return {
		rosetta: true,
		message: [
			"Node is running under Rosetta (x64) on arm64 hardware.",
			"Native-module commands (Vitest, Next, Playwright) can fail to load their platform",
			"binaries (e.g. Rollup) in this mode.",
			"Do NOT wrap dev/test/build in `doppler run` / `op run` — the provider CLI may be x64",
			"and forces the whole subtree into Rosetta.",
			"After `bun run kickoff` you have a materialized `.env` (symlinked into each app); run",
			"those commands directly so they use the native arm64 binaries.",
		].join(" "),
	};
}
