import type { AppName, EnvManifest, EnvVarMeta } from "@repo/config";
import type { ProjectSnapshot, ProjectVariable, ServiceVariable } from "./client";

export type Tier = "production" | "staging" | "preview";

export interface PlanChange {
	readonly kind: "add" | "update" | "remove" | "unmanaged";
	readonly level: "shared" | "service";
	readonly environmentId: string;
	readonly environmentName: string;
	readonly serviceId?: string;
	readonly serviceName?: string;
	readonly name: string;
	readonly currentValue?: string;
	readonly nextValue?: string;
	readonly reason: string;
}

export interface Plan {
	readonly projectId: string;
	readonly projectName: string;
	readonly changes: readonly PlanChange[];
}

function tierFor(environmentName: string): Tier {
	const lower = environmentName.toLowerCase();
	if (lower === "production" || lower === "prod") return "production";
	if (lower === "staging" || lower === "stage" || lower === "stg") return "staging";
	return "preview";
}

function sharedRef(sharedKey: string): string {
	return `\${{shared.${sharedKey}}}`;
}

export interface BuildPlanInput {
	readonly snapshot: ProjectSnapshot;
	readonly manifest: EnvManifest;
	readonly appForService: (service: { id: string; name: string }) => AppName | null;
	readonly valueFor: (name: string, tier: Tier) => string | undefined;
	// Optional prefix applied to project-level shared-bucket keys. Container
	// env names on services stay unprefixed. Empty string means no prefix.
	readonly sharedPrefix?: string;
}

export function buildPlan(input: BuildPlanInput): Plan {
	const { snapshot, manifest, appForService, valueFor } = input;
	const prefix = input.sharedPrefix ?? "";
	const sharedKeyFor = (name: string): string => `${prefix}${name}`;
	const changes: PlanChange[] = [];
	const managedSharedKeys = new Set(Object.keys(manifest).map(sharedKeyFor));
	const managedServiceKeys = new Set(Object.keys(manifest));

	const sharedByEnv = new Map<string, Map<string, ProjectVariable>>();
	for (const v of snapshot.sharedVariables) {
		let map = sharedByEnv.get(v.environmentId);
		if (!map) {
			map = new Map<string, ProjectVariable>();
			sharedByEnv.set(v.environmentId, map);
		}
		map.set(v.name, v);
	}
	const svcByEnvSvc = new Map<string, Map<string, ServiceVariable>>();
	for (const v of snapshot.serviceVariables) {
		const key = `${v.environmentId}::${v.serviceId}`;
		let map = svcByEnvSvc.get(key);
		if (!map) {
			map = new Map<string, ServiceVariable>();
			svcByEnvSvc.set(key, map);
		}
		map.set(v.name, v);
	}

	for (const env of snapshot.environments) {
		const tier = tierFor(env.name);
		const shared = sharedByEnv.get(env.id) ?? new Map();
		for (const meta of Object.values(manifest)) {
			const desired = valueFor(meta.name, tier);
			if (desired === undefined) continue;
			const sharedKey = sharedKeyFor(meta.name);
			const current = shared.get(sharedKey)?.value;
			if (current === undefined) {
				changes.push({
					kind: "add",
					level: "shared",
					environmentId: env.id,
					environmentName: env.name,
					name: sharedKey,
					nextValue: desired,
					reason: "declared in manifest, not yet in Railway",
				});
			} else if (current !== desired) {
				changes.push({
					kind: "update",
					level: "shared",
					environmentId: env.id,
					environmentName: env.name,
					name: sharedKey,
					currentValue: current,
					nextValue: desired,
					reason: "value differs from manifest",
				});
			}
		}
		for (const [name, v] of shared) {
			if (!managedSharedKeys.has(name)) {
				changes.push({
					kind: "unmanaged",
					level: "shared",
					environmentId: env.id,
					environmentName: env.name,
					name,
					currentValue: v.value,
					reason: "hand-driven; not touched by sync",
				});
			}
		}

		for (const svc of snapshot.services) {
			const app = appForService(svc);
			const svcMap = svcByEnvSvc.get(`${env.id}::${svc.id}`) ?? new Map();
			const desiredVars: EnvVarMeta[] = app
				? Object.values(manifest).filter((m) => m.scope === "shared" || m.scope.includes(app))
				: [];
			for (const meta of desiredVars) {
				const current = svcMap.get(meta.name)?.value;
				const sharedKey = sharedKeyFor(meta.name);
				const nextValue = sharedRef(sharedKey);
				if (current === undefined) {
					changes.push({
						kind: "add",
						level: "service",
						environmentId: env.id,
						environmentName: env.name,
						serviceId: svc.id,
						serviceName: svc.name,
						name: meta.name,
						nextValue,
						reason: `link ${svc.name} to shared.${sharedKey}`,
					});
				} else if (current !== nextValue) {
					changes.push({
						kind: "update",
						level: "service",
						environmentId: env.id,
						environmentName: env.name,
						serviceId: svc.id,
						serviceName: svc.name,
						name: meta.name,
						currentValue: current,
						nextValue,
						reason: `re-link ${svc.name} to shared.${sharedKey}`,
					});
				}
			}
			for (const [name, v] of svcMap) {
				if (!managedServiceKeys.has(name)) {
					changes.push({
						kind: "unmanaged",
						level: "service",
						environmentId: env.id,
						environmentName: env.name,
						serviceId: svc.id,
						serviceName: svc.name,
						name,
						currentValue: v.value,
						reason: "hand-driven on this service; not touched by sync",
					});
				}
			}
		}
	}

	return {
		projectId: snapshot.id,
		projectName: snapshot.name,
		changes,
	};
}
