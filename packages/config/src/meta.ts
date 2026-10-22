import * as v from "valibot";

export const APP_NAMES = ["web", "admin", "cms", "worker"] as const;
export type AppName = (typeof APP_NAMES)[number];

export type SecretScope = "shared" | readonly AppName[];

export interface SecretMetaInput {
	readonly scope: SecretScope;
	readonly sensitive: boolean;
	readonly description?: string;
	/**
	 * Override the auto-generated provider ref for specific providers.
	 * Use {{ENV}} as a placeholder for the environment tier (local, staging, production).
	 * Example: { doppler: "CUSTOM_DOPPLER_NAME" }
	 */
	readonly providerRefs?: Partial<Record<"doppler", string>>;
}

type SecretMetaValue = SecretMetaInput & {
	readonly kind: "secret";
	readonly [key: string]: unknown;
};

export function secretMeta<TInput>(input: SecretMetaInput) {
	const meta: SecretMetaValue = { kind: "secret", ...input };
	return v.metadata<TInput, SecretMetaValue>(meta);
}

export interface EnvVarMeta {
	readonly name: string;
	readonly scope: SecretScope;
	readonly sensitive: boolean;
	readonly required: boolean;
	readonly publicExposed: boolean;
	readonly description?: string;
	readonly providerRefs?: Partial<Record<"doppler", string>>;
}

export type EnvManifest = Record<string, EnvVarMeta>;

type AnySchema = {
	readonly type: string;
	readonly pipe?: readonly AnySchema[];
	readonly wrapped?: AnySchema;
	readonly entries?: Record<string, AnySchema>;
	readonly options?: readonly AnySchema[];
	readonly default?: unknown;
	readonly metadata?: { readonly kind?: string } & Record<string, unknown>;
};

const OPTIONAL_TYPES = new Set([
	"optional",
	"exact_optional",
	"nullable",
	"nullish",
	"undefinedable",
]);

function unwrap(schema: AnySchema): {
	inner: AnySchema;
	optional: boolean;
	hasDefault: boolean;
} {
	let cur: AnySchema = schema;
	let optional = false;
	let hasDefault = false;
	while (cur && OPTIONAL_TYPES.has(cur.type)) {
		optional = true;
		if (cur.default !== undefined) hasDefault = true;
		cur = cur.wrapped as AnySchema;
	}
	return { inner: cur, optional, hasDefault };
}

function findSecretMetaInPipe(schema: AnySchema): SecretMetaValue | undefined {
	const pipe = schema?.pipe;
	if (!Array.isArray(pipe)) return undefined;
	for (const action of pipe) {
		if (action?.type === "metadata" && action.metadata?.kind === "secret") {
			return action.metadata as unknown as SecretMetaValue;
		}
	}
	return undefined;
}

function findSecretMeta(schema: AnySchema): SecretMetaValue | undefined {
	return findSecretMetaInPipe(schema) ?? findSecretMetaInPipe(unwrap(schema).inner);
}

function collectEntries(schema: AnySchema): Record<string, AnySchema> {
	if (schema?.type === "object") {
		return (schema.entries ?? {}) as Record<string, AnySchema>;
	}
	if (schema?.type === "intersect" && Array.isArray(schema.options)) {
		const merged: Record<string, AnySchema> = {};
		for (const sub of schema.options) {
			Object.assign(merged, collectEntries(sub));
		}
		return merged;
	}
	return {};
}

export function getEnvManifest(schema: unknown): EnvManifest {
	const entries = collectEntries(schema as AnySchema);
	const manifest: EnvManifest = {};
	for (const [name, entrySchema] of Object.entries(entries)) {
		const meta = findSecretMeta(entrySchema);
		if (!meta) continue;
		const { optional, hasDefault } = unwrap(entrySchema);
		manifest[name] = {
			name,
			scope: meta.scope,
			sensitive: meta.sensitive,
			description: meta.description,
			required: !optional && !hasDefault,
			publicExposed: name.startsWith("NEXT_PUBLIC_"),
			providerRefs: meta.providerRefs,
		};
	}
	return manifest;
}

export function manifestForApp(manifest: EnvManifest, app: AppName): EnvVarMeta[] {
	return Object.values(manifest).filter((m) => m.scope === "shared" || m.scope.includes(app));
}

export function sharedVars(manifest: EnvManifest): EnvVarMeta[] {
	return Object.values(manifest).filter((m) => m.scope === "shared");
}
