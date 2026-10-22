// NOTE: The Railway GraphQL API schema used here was inferred from public documentation and
// community examples, NOT from a live introspection. Field names (especially `variables` query
// shape, `VariableUpsertInput`, `VariableDeleteInput`) may differ from the actual API.
// Before using `railway:sync --apply` against a real project, verify with:
//   curl -s -H "Authorization: Bearer $RAILWAY_API_TOKEN" \
//        -H "Content-Type: application/json" \
//        -d '{"query":"{__schema{queryType{fields{name}}}}"}' \
//        https://backboard.railway.app/graphql/v2
// TODO: Replace with verified schema once exercised against a live Railway project.
const RAILWAY_ENDPOINT = "https://backboard.railway.app/graphql/v2";

export interface ProjectVariable {
	readonly name: string;
	readonly value: string;
	readonly environmentId: string;
}

export interface ServiceVariable extends ProjectVariable {
	readonly serviceId: string;
}

export interface RailwayEnvironment {
	readonly id: string;
	readonly name: string;
}

export interface RailwayService {
	readonly id: string;
	readonly name: string;
}

export interface ProjectSnapshot {
	readonly id: string;
	readonly name: string;
	readonly environments: readonly RailwayEnvironment[];
	readonly services: readonly RailwayService[];
	readonly sharedVariables: readonly ProjectVariable[];
	readonly serviceVariables: readonly ServiceVariable[];
}

export class RailwayClient {
	constructor(
		private readonly token: string,
		private readonly fetchImpl: typeof fetch = fetch,
	) {}

	private async gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
		const res = await this.fetchImpl(RAILWAY_ENDPOINT, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${this.token}`,
			},
			body: JSON.stringify({ query, variables }),
		});
		if (!res.ok) {
			throw new Error(`Railway GraphQL HTTP ${res.status}: ${await res.text()}`);
		}
		const body = (await res.json()) as { data?: T; errors?: Array<{ message: string }> };
		if (body.errors?.length) {
			throw new Error(`Railway GraphQL error: ${body.errors.map((e) => e.message).join("; ")}`);
		}
		if (!body.data) throw new Error("Railway GraphQL returned no data");
		return body.data;
	}

	async fetchProject(projectId: string): Promise<ProjectSnapshot> {
		const data = await this.gql<{
			project: {
				id: string;
				name: string;
				environments: { edges: Array<{ node: { id: string; name: string } }> };
				services: { edges: Array<{ node: { id: string; name: string } }> };
				variables: {
					edges: Array<{
						node: { id: string; name: string; environmentId: string; serviceId: string | null };
					}>;
				};
			};
		}>(
			`query ProjectSnapshot($id: String!) {
				project(id: $id) {
					id
					name
					environments { edges { node { id name } } }
					services { edges { node { id name } } }
				}
			}`,
			{ id: projectId },
		);
		// Variables are fetched per env/service — Railway's schema requires a second call.
		const environments = data.project.environments.edges.map((e) => e.node);
		const services = data.project.services.edges.map((e) => e.node);

		const sharedVariables: ProjectVariable[] = [];
		const serviceVariables: ServiceVariable[] = [];
		for (const env of environments) {
			const sharedRes = await this.gql<{ variables: Record<string, string> }>(
				`query SharedVars($projectId: String!, $environmentId: String!) {
					variables(projectId: $projectId, environmentId: $environmentId)
				}`,
				{ projectId, environmentId: env.id },
			);
			for (const [name, value] of Object.entries(sharedRes.variables ?? {})) {
				sharedVariables.push({ name, value, environmentId: env.id });
			}
			for (const svc of services) {
				const svcRes = await this.gql<{ variables: Record<string, string> }>(
					`query SvcVars($projectId: String!, $environmentId: String!, $serviceId: String!) {
						variables(projectId: $projectId, environmentId: $environmentId, serviceId: $serviceId)
					}`,
					{ projectId, environmentId: env.id, serviceId: svc.id },
				);
				for (const [name, value] of Object.entries(svcRes.variables ?? {})) {
					serviceVariables.push({ name, value, environmentId: env.id, serviceId: svc.id });
				}
			}
		}

		return {
			id: data.project.id,
			name: data.project.name,
			environments,
			services,
			sharedVariables,
			serviceVariables,
		};
	}

	async upsertVariable(
		projectId: string,
		environmentId: string,
		name: string,
		value: string,
		serviceId?: string,
	): Promise<void> {
		await this.gql(
			`mutation Upsert($input: VariableUpsertInput!) {
				variableUpsert(input: $input)
			}`,
			{
				input: {
					projectId,
					environmentId,
					name,
					value,
					...(serviceId ? { serviceId } : {}),
				},
			},
		);
	}

	async deleteVariable(
		projectId: string,
		environmentId: string,
		name: string,
		serviceId?: string,
	): Promise<void> {
		await this.gql(
			`mutation Delete($input: VariableDeleteInput!) {
				variableDelete(input: $input)
			}`,
			{
				input: {
					projectId,
					environmentId,
					name,
					...(serviceId ? { serviceId } : {}),
				},
			},
		);
	}
}
