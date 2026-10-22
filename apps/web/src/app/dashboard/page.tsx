import { UserNav } from "@/components/user-nav";
import { getSession } from "@/lib/auth-server";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@repo/ui/components/card";

export default async function DashboardPage() {
	const session = await getSession();

	// session is guaranteed by the layout guard
	// biome-ignore lint/style/noNonNullAssertion: layout middleware ensures session exists
	const user = session!.user;

	return (
		<div className="min-h-screen">
			<header className="border-b">
				<div className="flex h-16 items-center justify-between px-6">
					<h1 className="text-lg font-semibold">Dashboard</h1>
					<UserNav name={user.name} email={user.email} image={user.image ?? null} />
				</div>
			</header>
			<main className="p-6">
				<Card>
					<CardHeader>
						<CardTitle>Welcome back, {user.name}</CardTitle>
						<CardDescription>You are signed in as {user.email}</CardDescription>
					</CardHeader>
					<CardContent>
						<p className="text-muted-foreground">
							This is your authenticated dashboard. Start building your app from here.
						</p>
					</CardContent>
				</Card>
			</main>
		</div>
	);
}
