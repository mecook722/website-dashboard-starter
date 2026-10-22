import { requireAdminPage } from "@/lib/auth";
import { prisma } from "@repo/db";
import { UserRoleActions } from "./user-role-actions";

// Reference admin section. Note the guard: even though the layout already ran `requireAdminPage`,
// this page re-checks before reading data. Layout auth is not re-evaluated on every client-side
// navigation, so a page that reads sensitive data verifies at its own data boundary.
export default async function UsersPage() {
	await requireAdminPage();

	const users = await prisma.user.findMany({
		orderBy: { createdAt: "desc" },
		take: 50,
		select: { id: true, name: true, email: true, role: true, emailVerified: true },
	});

	return (
		<div className="flex flex-col gap-6">
			<div>
				<h1 className="text-2xl font-semibold">Users</h1>
				<p className="text-sm text-muted-foreground">{users.length} most recent</p>
			</div>
			<div className="overflow-x-auto rounded-lg border">
				<table className="w-full text-sm">
					<thead className="border-b bg-muted/50 text-left">
						<tr>
							<th className="px-4 py-2 font-medium">Name</th>
							<th className="px-4 py-2 font-medium">Email</th>
							<th className="px-4 py-2 font-medium">Role</th>
							<th className="px-4 py-2 font-medium">Verified</th>
							<th className="px-4 py-2 font-medium">Actions</th>
						</tr>
					</thead>
					<tbody>
						{users.map((user) => (
							<tr key={user.id} className="border-b last:border-0">
								<td className="px-4 py-2">{user.name}</td>
								<td className="px-4 py-2 text-muted-foreground">{user.email}</td>
								<td className="px-4 py-2">{user.role}</td>
								<td className="px-4 py-2">{user.emailVerified ? "Yes" : "No"}</td>
								<td className="px-4 py-2">
									<UserRoleActions userId={user.id} role={user.role} />
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}
