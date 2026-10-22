"use client";

import { Button } from "@repo/ui/components/button";
import { useState, useTransition } from "react";
import { setUserRole } from "./actions";

export function UserRoleActions({ userId, role }: { userId: string; role: string }) {
	const [pending, startTransition] = useTransition();
	const [error, setError] = useState("");
	const next = role === "admin" ? "user" : "admin";

	function toggle() {
		setError("");
		startTransition(async () => {
			const result = await setUserRole(userId, next);
			if (!result.ok) setError(result.error);
		});
	}

	return (
		<div className="flex items-center gap-2">
			<Button variant="outline" size="sm" onClick={toggle} disabled={pending}>
				{pending ? "…" : role === "admin" ? "Demote" : "Make admin"}
			</Button>
			{error && <span className="text-xs text-destructive">{error}</span>}
		</div>
	);
}
