import { has, run } from "../util/shell";
import type { AdapterAvailability, EnvTier, SecretsAdapter } from "./types";

function configFor(env: EnvTier): string {
	if (env === "local") return "dev";
	if (env === "staging") return "stg";
	return "prd";
}

export const dopplerAdapter: SecretsAdapter = {
	name: "doppler",

	async checkAvailable(): Promise<AdapterAvailability> {
		if (!has("doppler")) {
			return {
				ok: false,
				message: "Doppler CLI not installed. Install: https://docs.doppler.com/docs/cli-install",
			};
		}
		const whoami = run("doppler", ["me"]);
		if (whoami.code !== 0) {
			return { ok: false, message: "Not logged in to Doppler. Run: doppler login" };
		}
		return { ok: true };
	},

	formatRef(name: string): string {
		// In .env.template, Doppler vars are represented by the name itself;
		// resolution happens via `doppler secrets download --no-file --format env`.
		return name;
	},

	async createPlaceholder(name, env) {
		const ref = this.formatRef(name, env);
		const config = configFor(env);
		const existing = run("doppler", ["secrets", "get", name, "--config", config, "--plain"]);
		if (existing.code === 0) {
			return { ref, alreadyExisted: true };
		}
		const res = run("doppler", [
			"secrets",
			"set",
			name,
			"REPLACE_ME",
			"--config",
			config,
			"--silent",
		]);
		if (res.code !== 0) {
			throw new Error(`Failed to set Doppler placeholder for ${name}: ${res.stderr}`);
		}
		return { ref, alreadyExisted: false };
	},

	async get(name, env) {
		const res = run("doppler", ["secrets", "get", name, "--config", configFor(env), "--plain"]);
		if (res.code !== 0) return null;
		const value = res.stdout.trim();
		return value === "" ? null : value;
	},

	async set(name, value, env) {
		const res = run("doppler", [
			"secrets",
			"set",
			name,
			value,
			"--config",
			configFor(env),
			"--silent",
		]);
		if (res.code !== 0) throw new Error(`doppler secrets set failed: ${res.stderr}`);
	},
};

// ─── Topology-aware helpers (used by secrets:pull for the Common + per-service
// project layout; the single-project `get`/`set` above stay for the audit/push
// paths and the legacy single-project setup). ───

// Parse `doppler secrets download --format env` output into a name→value map,
// stripping a single wrapping quote pair Doppler may add around values.
export function parseDopplerEnv(out: string): Map<string, string> {
	const map = new Map<string, string>();
	for (const line of out.split(/\r?\n/)) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith("#")) continue;
		const m = trimmed.match(/^([A-Z0-9_]+)=(.*)$/);
		if (!m) continue;
		let value = m[2] ?? "";
		const quoted =
			value.length >= 2 &&
			((value.startsWith('"') && value.endsWith('"')) ||
				(value.startsWith("'") && value.endsWith("'")));
		if (quoted) value = value.slice(1, -1);
		map.set(m[1] as string, value);
	}
	return map;
}

export function dopplerConfigExists(project: string, config: string): boolean {
	const res = run("doppler", ["configs", "get", config, "--project", project, "--json"]);
	return res.code === 0;
}

// Bulk-download one project/config's secrets. Returns null if the project or
// config doesn't exist (so pull can warn + skip rather than crash).
export function dopplerDownload(project: string, config: string): Map<string, string> | null {
	const res = run("doppler", [
		"secrets",
		"download",
		"--project",
		project,
		"--config",
		config,
		"--no-file",
		"--format",
		"env",
	]);
	if (res.code !== 0) return null;
	return parseDopplerEnv(res.stdout);
}

// For local dev, prefer the project's `dev_personal` branch config when it exists
// (it inherits `dev`, so it layers a developer's overrides on the team baseline);
// otherwise fall back to `dev`. staging/production always use their root config.
export function resolveDopplerConfig(project: string, env: EnvTier): string {
	if (env === "local" && dopplerConfigExists(project, "dev_personal")) return "dev_personal";
	return configFor(env);
}
