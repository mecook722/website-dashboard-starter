import type { SecretScope } from "@repo/config";
import ts from "typescript";

export interface DeclareInsertOpts {
	name: string;
	scope: SecretScope;
	sensitive: boolean;
	description?: string;
	required: boolean;
}

export function scopeLiteral(scope: SecretScope): string {
	if (scope === "shared") return `"shared"`;
	return `[${scope.map((s) => `"${s}"`).join(", ")}]`;
}

export function buildEntryText(opts: DeclareInsertOpts): string {
	const schemaInner = opts.required ? "v.string()" : "v.optional(v.string())";
	const metaArgs = [`scope: ${scopeLiteral(opts.scope)}`, `sensitive: ${opts.sensitive}`];
	if (opts.description) metaArgs.push(`description: ${JSON.stringify(opts.description)}`);
	return `\t${opts.name}: v.pipe(\n\t\t${schemaInner},\n\t\tsecretMeta({ ${metaArgs.join(", ")} }),\n\t),\n`;
}

export function chooseTargetSchema(opts: DeclareInsertOpts): "coreSchema" | "integratedSchema" {
	if (opts.required && opts.scope !== "shared") {
		const scopeStr = JSON.stringify(opts.scope);
		throw new Error(
			`--required can only be used with --scope shared.\nA required var scoped to ${scopeStr} would crash all other apps at startup.\nEither use --scope shared or remove --required (makes the var optional).`,
		);
	}
	if (opts.required && opts.scope === "shared") return "coreSchema";
	return "integratedSchema";
}

export function __insertIntoSchemaForTest(
	source: string,
	opts: DeclareInsertOpts,
): { next: string; inserted: boolean } {
	const sf = ts.createSourceFile("env.ts", source, ts.ScriptTarget.Latest, true);
	const targetName = chooseTargetSchema(opts);

	let insertPos = -1;
	function visit(node: ts.Node): void {
		if (
			ts.isVariableDeclaration(node) &&
			ts.isIdentifier(node.name) &&
			node.name.text === targetName &&
			node.initializer &&
			ts.isCallExpression(node.initializer)
		) {
			const call = node.initializer;
			if (call.arguments.length > 0 && ts.isObjectLiteralExpression(call.arguments[0]!)) {
				const obj = call.arguments[0] as ts.ObjectLiteralExpression;
				insertPos = obj.getEnd() - 1;
			}
		}
		ts.forEachChild(node, visit);
	}
	visit(sf);

	if (insertPos === -1) {
		return { next: source, inserted: false };
	}
	const before = source.slice(0, insertPos);
	const after = source.slice(insertPos);
	const trimmedBefore = before.replace(/\s*$/, "\n");
	return { next: trimmedBefore + buildEntryText(opts) + after.replace(/^\s*/, ""), inserted: true };
}
