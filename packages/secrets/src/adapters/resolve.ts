import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { repoRoot } from "../util/paths";
import { dopplerAdapter } from "./doppler";
import { envAdapter } from "./env";
import type { ProviderName, SecretsAdapter } from "./types";

const PROVIDER_FILE = ".secrets-provider";

export function providerFilePath(): string {
	return join(repoRoot(), PROVIDER_FILE);
}

/**
 * Resolve the active provider from the `SECRETS_PROVIDER` override and the
 * `.secrets-provider` file contents. Pure so the precedence + default are testable.
 * Defaults to `env` (the .env-first / no-secret-manager mode) so a fresh clone or a
 * one-click deploy works without installing `op` or `doppler`.
 */
export function resolveProviderName(
	envOverride: string | undefined,
	fileContents: string | null,
): ProviderName {
	if (envOverride && isValidProvider(envOverride)) return envOverride;
	const fromFile = fileContents?.trim();
	if (fromFile && isValidProvider(fromFile)) return fromFile;
	return "env";
}

export function readActiveProvider(): ProviderName {
	const path = providerFilePath();
	const fileContents = existsSync(path) ? readFileSync(path, "utf8") : null;
	return resolveProviderName(process.env.SECRETS_PROVIDER, fileContents);
}

export function writeActiveProvider(provider: ProviderName): void {
	writeFileSync(providerFilePath(), `${provider}\n`, "utf8");
}

export function isValidProvider(value: string): value is ProviderName {
	return value === "doppler" || value === "env";
}

export function adapterFor(provider: ProviderName): SecretsAdapter {
	if (provider === "doppler") return dopplerAdapter;
	return envAdapter;
}

export function activeAdapter(): SecretsAdapter {
	return adapterFor(readActiveProvider());
}
