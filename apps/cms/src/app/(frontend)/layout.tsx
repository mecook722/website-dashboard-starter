import type { Metadata } from "next";
import type React from "react";

export const metadata: Metadata = {
	title: "CMS",
	description: "Payload CMS",
};

// Root layout for the non-admin route group. The Payload admin under (payload)
// renders its own <html> via @payloadcms/next's RootLayout, so these are two
// independent root layouts (Next supports this when app/layout.tsx is absent).
export default function FrontendLayout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en">
			<body>{children}</body>
		</html>
	);
}
