import { type AppName, envSchema, getEnvManifest } from "@repo/config";
import { RailwayClient } from "./client";
import { loadProjectConfig, resolveSharedPrefix } from "./config";
import { type Plan, type PlanChange, type Tier, buildPlan } from "./plan";

export interface SyncOptions {
	readonly apply: boolean;
	readonly removeUnmanaged: boolean;
	readonly token: string;
	readonly valueFor?: (name: string, tier: Tier) => string | undefined;
}

export async function runSync(opts: SyncOptions): Promise<Plan> {
	const config = loadProjectConfig();
	const client = new RailwayClient(opts.token);
	const snapshot = await client.fetchProject(config.projectId);
	const manifest = getEnvManifest(envSchema);

	const appForService = (svc: { name: string }): AppName | null => {
		const mapped = config.serviceMap[svc.name];
		return mapped ?? null;
	};

	const valueFor =
		opts.valueFor ??
		((_name: string, _tier: Tier): string | undefined => {
			// Default: we only know shared vars should be empty placeholders unless an override
			// source is provided. Users typically feed `valueFor` from the secret manager via
			// `secrets:pull --tier <staging|production>` ahead of `railway:sync`.
			return undefined;
		});

	const sharedPrefix = resolveSharedPrefix(config);
	const plan = buildPlan({ snapshot, manifest, appForService, valueFor, sharedPrefix });

	if (!opts.apply) return plan;

	for (const change of plan.changes) {
		if (change.kind === "unmanaged" && !opts.removeUnmanaged) continue;
		if (change.kind === "remove" || (change.kind === "unmanaged" && opts.removeUnmanaged)) {
			await client.deleteVariable(
				config.projectId,
				change.environmentId,
				change.name,
				change.serviceId,
			);
			continue;
		}
		if (change.kind === "add" || change.kind === "update") {
			if (change.nextValue === undefined) continue;
			await client.upsertVariable(
				config.projectId,
				change.environmentId,
				change.name,
				change.nextValue,
				change.serviceId,
			);
		}
	}
	return plan;
}

export function formatPlan(plan: Plan): string {
	const lines: string[] = [`Railway project: ${plan.projectName} (${plan.projectId})`, ""];
	if (plan.changes.length === 0) {
		lines.push("✓ no drift — Railway matches the manifest");
		return lines.join("\n");
	}
	const byKind: Record<PlanChange["kind"], PlanChange[]> = {
		add: [],
		update: [],
		remove: [],
		unmanaged: [],
	};
	for (const c of plan.changes) byKind[c.kind].push(c);
	const render = (label: string, sym: string, group: PlanChange[]) => {
		if (group.length === 0) return;
		lines.push(`${sym} ${label} (${group.length}):`);
		for (const c of group) {
			const where =
				c.level === "shared"
					? `shared[${c.environmentName}]`
					: `${c.serviceName}[${c.environmentName}]`;
			const next = c.nextValue ? ` = ${c.nextValue}` : "";
			lines.push(`    ${where}  ${c.name}${next}`);
		}
		lines.push("");
	};
	render("add", "+", byKind.add);
	render("update", "~", byKind.update);
	render("remove", "-", byKind.remove);
	render("unmanaged (hand-driven — left alone)", "·", byKind.unmanaged);
	return lines.join("\n");
}
