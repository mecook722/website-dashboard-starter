"use client";

import { signOut } from "@repo/auth/client";
import { Button } from "@repo/ui/components/button";

// Admin shares the main app's session; signing out here ends it everywhere. Send the user to the
// main app afterward (admin has no signed-out UI of its own).
export function SignOutButton({ webBase }: { webBase: string }) {
	async function handleSignOut() {
		await signOut();
		window.location.href = webBase || "/";
	}

	return (
		<Button variant="ghost" size="sm" onClick={handleSignOut}>
			Sign out
		</Button>
	);
}
