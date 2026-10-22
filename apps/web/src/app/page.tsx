import { Button } from "@repo/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@repo/ui/components/card";
import Link from "next/link";

export default function HomePage() {
	return (
		<div className="flex min-h-screen flex-col items-center justify-center p-4">
			<Card className="w-full max-w-md">
				<CardHeader className="text-center">
					<CardTitle className="text-3xl">Welcome</CardTitle>
					<CardDescription>Production-ready Next.js monorepo starter</CardDescription>
				</CardHeader>
				<CardContent className="flex flex-col gap-3">
					<Link href="/register">
						<Button className="w-full" size="lg">
							Get Started
						</Button>
					</Link>
					<Link href="/login">
						<Button variant="outline" className="w-full" size="lg">
							Sign In
						</Button>
					</Link>
					<Link href="/dashboard">
						<Button variant="ghost" className="w-full" size="lg">
							Dashboard
						</Button>
					</Link>
					{process.env.NODE_ENV === "development" && (
						<Link href="/dev">
							<Button variant="ghost" className="w-full text-muted-foreground" size="sm">
								Dev Status
							</Button>
						</Link>
					)}
				</CardContent>
			</Card>
		</div>
	);
}
