import type { AdapterAvailability, SecretsAdapter } from "./types";

/**
 * The `.env`-first provider — for running with no secret manager.
 *
 * Values live directly in local `.env` / `apps/<app>/.env.local` files and in the
 * deployment platform's own environment (e.g. the Railway dashboard). There is no
 * external store to authenticate against, create placeholders in, or sync to — so
 * `pull`/`push` short-circuit to a friendly no-op and `.env.template` renders as
 * plain `KEY=` lines for the user to fill in.
 *
 * This is the default when no `.secrets-provider` is set, so a freshly cloned or
 * one-click-deployed repo works without installing `op` or `doppler`.
 */
export const envAdapter: SecretsAdapter = {
	name: "env",

	async checkAvailable(): Promise<AdapterAvailability> {
		return { ok: true };
	},

	formatRef(): string {
		// No provider reference — the value is the env var itself.
		return "";
	},

	async createPlaceholder() {
		// Nothing to create: the var is declared in the manifest and filled in by hand.
		return { ref: "", alreadyExisted: false };
	},

	async get(): Promise<string | null> {
		return null;
	},

	async set(): Promise<void> {
		// no-op: values are managed directly in .env / the platform dashboard
	},
};
