import { requireAdminPage } from "@/lib/auth";
import { headers } from "next/headers";
import { AdminNav } from "../../components/admin-nav";
import { SignOutButton } from "../../components/sign-out-button";

const webBase = (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");

// Guard + chrome for every admin route except `/login` (that page lives outside this group, in
// `app/login/`, so it renders under the bare root layout instead — see `app/layout.tsx`).
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
	// Authoritative gate for page *renders*. Unauthenticated users go to admin's own login with a
	// callbackURL so they return here after signing in; non-admins go to the main app's dashboard —
	// they're logged in, just not an admin, so they belong in the app, not the marketing home. The
	// requested URL is forwarded by the edge proxy as `x-admin-url`.
	//
	// NOTE: this guards renders only. Route handlers (app/api/*) and server actions do NOT run this
	// layout — each must call `getAdminSession()` itself (see lib/auth.ts and app/(admin)/users).
	const requestedUrl = (await headers()).get("x-admin-url") ?? undefined;
	const session = await requireAdminPage(requestedUrl);

	return (
		<div className="flex min-h-screen">
			<aside className="flex w-60 flex-col gap-6 border-r p-4">
				<div className="px-3 text-lg font-semibold">Admin</div>
				<AdminNav />
			</aside>
			<div className="flex flex-1 flex-col">
				<header className="flex h-14 items-center justify-between border-b px-6">
					<span className="text-sm text-muted-foreground">Internal admin</span>
					<div className="flex items-center gap-3">
						<span className="text-sm text-muted-foreground">{session.user.email}</span>
						<SignOutButton webBase={webBase} />
					</div>
				</header>
				<main className="flex-1 p-6">{children}</main>
			</div>
		</div>
	);
}
