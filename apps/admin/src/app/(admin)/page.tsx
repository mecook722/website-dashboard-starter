import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@repo/ui/components/card";

export default function AdminHomePage() {
	return (
		<div className="flex flex-col gap-6">
			<div>
				<h1 className="text-2xl font-semibold">Dashboard</h1>
				<p className="text-sm text-muted-foreground">Internal tools live here.</p>
			</div>
			<Card className="max-w-xl">
				<CardHeader>
					<CardTitle>Build your admin</CardTitle>
					<CardDescription>Add a section, then wire it into the sidebar.</CardDescription>
				</CardHeader>
				<CardContent className="text-sm text-muted-foreground">
					Add a page under <code>app/(admin)/&lt;section&gt;/</code>, a link in{" "}
					<code>components/admin-nav.tsx</code>, and guard every page, route handler, and action
					(see <code>app/(admin)/users/</code> for the reference pattern).
				</CardContent>
			</Card>
		</div>
	);
}
