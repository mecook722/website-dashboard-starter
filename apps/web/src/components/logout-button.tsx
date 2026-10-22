"use client";

import { signOut } from "@repo/auth/client";
import { Button } from "@repo/ui/components/button";
import { useRouter } from "next/navigation";

export function LogoutButton() {
	const router = useRouter();

	async function handleLogout() {
		await signOut();
		router.push("/");
	}

	return (
		<Button variant="ghost" size="sm" onClick={handleLogout}>
			Sign Out
		</Button>
	);
}
