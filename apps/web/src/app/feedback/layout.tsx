import { requireSession } from "@/lib/auth-server";

// Feedback is available to signed-in users. Mirrors the dashboard guard: the
// layout enforces a session (redirecting to login otherwise), so the page and
// its server action can attribute the submission to the current user.
export default async function FeedbackLayout({ children }: { children: React.ReactNode }) {
	await requireSession();
	return <>{children}</>;
}
