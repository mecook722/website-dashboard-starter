import { describe, expect, it } from "vitest";
import { renameContent } from "../rename";

const id = { name: "acme", scope: "@acme" };

describe("renameContent — scope token", () => {
	it("replaces @repo/ in imports and --filter targets", () => {
		expect(renameContent('import { db } from "@repo/db";', id)).toBe(
			'import { db } from "@acme/db";',
		);
		expect(renameContent("bun run --filter @repo/web build", id)).toBe(
			"bun run --filter @acme/web build",
		);
	});
});

describe("renameContent — universal starter substitutions", () => {
	it("renames starter-repo to the project name", () => {
		expect(renameContent('"name": "starter-repo"', id)).toBe('"name": "acme"');
	});

	it("leaves the ai_starter_repo upstream URL untouched", () => {
		const url = "https://github.com/dpcleitao/ai_starter_repo";
		expect(renameContent(url, id, { infra: true })).toBe(url);
	});

	it("rewrites op:// vault paths", () => {
		expect(renameContent("op://starter/local/railway/api-token", id)).toBe(
			"op://acme/local/railway/api-token",
		);
	});

	it("rewrites anchored postgres credentials anywhere", () => {
		expect(renameContent("POSTGRES_USER: starter", id)).toBe("POSTGRES_USER: acme");
		expect(renameContent("postgresql://starter:starter@localhost:5432/db", id)).toBe(
			"postgresql://acme:acme@localhost:5432/db",
		);
		expect(renameContent("pg_isready -U starter", id)).toBe("pg_isready -U acme");
		expect(renameContent('PG_DB="starter"', id)).toBe('PG_DB="acme"');
	});
});

describe("renameContent — infra resource families", () => {
	it("rewrites resource names only on infra files", () => {
		const line = "container_name: starter-minio";
		expect(renameContent(line, id, { infra: true })).toBe("container_name: acme-minio");
		// non-infra leaves the family alone (prose-safety)
		expect(renameContent(line, id)).toBe(line);
	});

	it("catches NEW infra resources via the family pattern (drift-proof)", () => {
		expect(renameContent("container_name: starter-elasticsearch", id, { infra: true })).toBe(
			"container_name: acme-elasticsearch",
		);
		expect(renameContent("POSTGRES_DB: starter_test", id, { infra: true })).toBe(
			"POSTGRES_DB: acme_test",
		);
	});

	it("renames the minio bootstrap user and password together", () => {
		expect(
			renameContent("mc alias set local http://minio:9000 starter starter-minio-password", id, {
				infra: true,
			}),
		).toBe("mc alias set local http://minio:9000 acme acme-minio-password");
	});

	it("renames the bare username in console-credential displays", () => {
		expect(renameContent("Console (starter / starter-minio-password)", id, { infra: true })).toBe(
			"Console (acme / acme-minio-password)",
		);
	});
});

describe("renameContent — idempotence", () => {
	it("is a no-op when applied a second time", () => {
		const once = renameContent(
			"@repo/db starter-postgres POSTGRES_USER: starter op://starter/x",
			id,
			{ infra: true },
		);
		expect(renameContent(once, id, { infra: true })).toBe(once);
	});
});
