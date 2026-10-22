import ts from "typescript";

export interface Reference {
	readonly name: string;
	readonly file: string;
	readonly line: number;
}

export function extractReferences(
	file: string,
	content: string,
): { statics: Reference[]; dynamic: Reference[] } {
	const sourceFile = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true);
	const statics: Reference[] = [];
	const dynamic: Reference[] = [];

	function visit(node: ts.Node): void {
		if (
			ts.isPropertyAccessExpression(node) &&
			ts.isPropertyAccessExpression(node.expression) &&
			node.expression.name.text === "env" &&
			ts.isIdentifier(node.expression.expression) &&
			node.expression.expression.text === "process"
		) {
			const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
			statics.push({ name: node.name.text, file, line: line + 1 });
		} else if (
			ts.isElementAccessExpression(node) &&
			ts.isPropertyAccessExpression(node.expression) &&
			node.expression.name.text === "env" &&
			ts.isIdentifier(node.expression.expression) &&
			node.expression.expression.text === "process"
		) {
			const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
			if (ts.isStringLiteral(node.argumentExpression)) {
				statics.push({ name: node.argumentExpression.text, file, line: line + 1 });
			} else {
				dynamic.push({ name: "<dynamic>", file, line: line + 1 });
			}
		}
		ts.forEachChild(node, visit);
	}
	visit(sourceFile);
	return { statics, dynamic };
}
