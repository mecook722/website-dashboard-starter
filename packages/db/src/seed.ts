import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
	console.log("Seeding database...");

	// Note: demo user for development. Use the /register flow to create real users.
	// Better Auth handles password hashing via the auth API, so we don't seed passwords here.
	const user = await prisma.user.upsert({
		where: { email: "demo@example.com" },
		update: {},
		create: {
			name: "Demo User",
			email: "demo@example.com",
			emailVerified: true,
		},
	});

	console.log(`Seeded user: ${user.email} (id: ${user.id})`);
}

main()
	.then(async () => {
		await prisma.$disconnect();
	})
	.catch(async (e) => {
		console.error(e);
		await prisma.$disconnect();
		process.exit(1);
	});
