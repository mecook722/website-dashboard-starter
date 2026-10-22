import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
	title: "Admin",
	description: "Internal admin dashboard",
};

// Bare root layout — no guard, no chrome. `/login` renders under this layout too, so gating here
// would lock admins out of their own sign-in page. The guard + admin chrome live in
// `(admin)/layout.tsx`, which wraps every route except `/login`.
export default function RootLayout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en">
			<body className="min-h-screen bg-background font-sans antialiased">{children}</body>
		</html>
	);
}
