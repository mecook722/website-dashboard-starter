export type EnvTier = "local" | "staging" | "production";

export type ProviderName = "doppler" | "env";

export interface AdapterAvailability {
	readonly ok: boolean;
	readonly message?: string;
}

export interface SecretsAdapter {
	readonly name: ProviderName;
	checkAvailable(): Promise<AdapterAvailability>;
	formatRef(name: string, env: EnvTier): string;
	createPlaceholder(
		name: string,
		env: EnvTier,
	): Promise<{ readonly ref: string; readonly alreadyExisted: boolean }>;
	get(name: string, env: EnvTier): Promise<string | null>;
	set(name: string, value: string, env: EnvTier): Promise<void>;
}
