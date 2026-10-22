import { PrismaClient } from "@prisma/client";

// Promote a user to the admin role by email. Role is `input: false` in Better Auth, so it can
// never be set from the sign-up/update API — this server-side script is the sanctioned way in.
//
//   bun run db:make-admin you@example.com

const prisma = new PrismaClient();

async function main() {
	const email = process.argv[2]?.trim();
	if (!email) {
		console.error("Usage: bun run db:make-admin <email>");
		process.exit(1);
	}

	const user = await prisma.user.update({
		where: { email },
		data: { role: "admin" },
		select: { id: true, email: true, role: true },
	});

	console.log(`Promoted ${user.email} → role=${user.role} (id: ${user.id})`);
}

main()
	.then(async () => {
		await prisma.$disconnect();
	})
	.catch(async (e) => {
		// Prisma throws P2025 when no user matches the email — surface a clear message.
		if (e instanceof Error && "code" in e && (e as { code?: string }).code === "P2025") {
			console.error(`No user found with email "${process.argv[2]}".`);
		} else {
			console.error(e);
		}
		await prisma.$disconnect();
		process.exit(1);
	});
