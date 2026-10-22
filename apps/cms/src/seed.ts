import config from "@payload-config";
import { getPayload } from "payload";

// Dev-only seed: a first admin user + a sample "home" page. Idempotent — it
// no-ops when data already exists. Run with: bun run --filter @repo/cms seed
//
// ⚠ The admin credentials below are DEV defaults. Change them (or delete the
// user and create your own via /admin) before any non-local use.
const ADMIN_EMAIL = "admin@example.com";
const ADMIN_PASSWORD = "changeme-admin-password";

async function seed(): Promise<void> {
	const payload = await getPayload({ config });

	const users = await payload.find({ collection: "users", limit: 1 });
	if (users.totalDocs === 0) {
		await payload.create({
			collection: "users",
			data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
		});
		payload.logger.info(`Created admin user ${ADMIN_EMAIL} (DEV password — change it)`);
	} else {
		payload.logger.info("Users already exist — skipping admin seed");
	}

	const home = await payload.find({
		collection: "pages",
		where: { slug: { equals: "home" } },
		limit: 1,
	});
	if (home.totalDocs === 0) {
		await payload.create({ collection: "pages", data: { title: "Home", slug: "home" } });
		payload.logger.info("Created sample 'home' page");
	}

	process.exit(0);
}

seed().catch((err) => {
	console.error(err);
	process.exit(1);
});
