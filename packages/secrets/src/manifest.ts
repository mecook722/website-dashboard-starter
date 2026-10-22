import { type EnvManifest, envSchema, getEnvManifest } from "@repo/config";

export function loadManifest(): EnvManifest {
	return getEnvManifest(envSchema);
}

export type { EnvManifest };
