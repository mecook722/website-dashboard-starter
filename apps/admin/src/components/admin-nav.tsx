"use client";

import { cn } from "@repo/ui/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

// The admin sidebar. Add a section here and create the matching page under `app/(admin)/<section>/`
// — keeping navigation and routes in step. Each page/route must still guard itself (see lib/auth.ts).
const NAV_ITEMS = [
	{ href: "/", label: "Dashboard" },
	{ href: "/users", label: "Users" },
];

export function AdminNav() {
	const pathname = usePathname();

	return (
		<nav className="flex flex-col gap-1">
			{NAV_ITEMS.map((item) => {
				const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
				return (
					<Link
						key={item.href}
						href={item.href}
						className={cn(
							"rounded-md px-3 py-2 text-sm font-medium transition-colors",
							active
								? "bg-primary text-primary-foreground"
								: "text-muted-foreground hover:bg-muted hover:text-foreground",
						)}
					>
						{item.label}
					</Link>
				);
			})}
		</nav>
	);
}
