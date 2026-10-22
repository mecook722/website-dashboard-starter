"use client";

import { feedback } from "@repo/copy/feedback";
import { Button } from "@repo/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@repo/ui/components/card";
import { Input } from "@repo/ui/components/input";
import { Label } from "@repo/ui/components/label";
import { useState } from "react";
import { submitFeedback } from "./actions";

// Client component for the canonical /feedback feature. It calls the server
// action and renders each `ActionResult` state — success, validation error,
// internal error — using copy strings. All UI text comes from `@repo/copy`.
export default function FeedbackPage() {
	const [message, setMessage] = useState("");
	const [rating, setRating] = useState("");
	const [status, setStatus] = useState<"idle" | "submitting" | "success">("idle");
	const [error, setError] = useState("");

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		setError("");
		setStatus("submitting");

		// Coerce the optional rating field: empty string -> undefined (no rating),
		// otherwise a number the server schema validates as 1–5.
		const trimmedRating = rating.trim();
		const result = await submitFeedback({
			message,
			rating: trimmedRating === "" ? undefined : Number(trimmedRating),
		});

		if (result.ok) {
			setStatus("success");
			setMessage("");
			setRating("");
			return;
		}

		setStatus("idle");
		setError(
			result.error.code === "ValidationError"
				? feedback.errors.validation
				: feedback.errors.generic,
		);
	}

	if (status === "success") {
		return (
			<div className="flex min-h-screen items-center justify-center p-4">
				<Card className="w-full max-w-md">
					<CardHeader className="text-center">
						<CardTitle className="text-2xl">{feedback.success.title}</CardTitle>
						<CardDescription>{feedback.success.description}</CardDescription>
					</CardHeader>
					<CardFooter>
						<Button
							type="button"
							variant="outline"
							className="w-full"
							onClick={() => setStatus("idle")}
						>
							{feedback.success.again}
						</Button>
					</CardFooter>
				</Card>
			</div>
		);
	}

	const submitting = status === "submitting";

	return (
		<div className="flex min-h-screen items-center justify-center p-4">
			<Card className="w-full max-w-md">
				<CardHeader className="text-center">
					<CardTitle className="text-2xl">{feedback.title}</CardTitle>
					<CardDescription>{feedback.description}</CardDescription>
				</CardHeader>
				<form onSubmit={handleSubmit}>
					<CardContent className="flex flex-col gap-4">
						{error && (
							<div
								role="alert"
								className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
							>
								{error}
							</div>
						)}
						<div className="flex flex-col gap-2">
							<Label htmlFor="message">{feedback.fields.message.label}</Label>
							<textarea
								id="message"
								name="message"
								rows={4}
								placeholder={feedback.fields.message.placeholder}
								value={message}
								onChange={(e) => setMessage(e.target.value)}
								required
								className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
							/>
						</div>
						<div className="flex flex-col gap-2">
							<Label htmlFor="rating">{feedback.fields.rating.label}</Label>
							<Input
								id="rating"
								name="rating"
								type="number"
								min={1}
								max={5}
								placeholder={feedback.fields.rating.placeholder}
								value={rating}
								onChange={(e) => setRating(e.target.value)}
							/>
							<p className="text-sm text-muted-foreground">{feedback.fields.rating.hint}</p>
						</div>
					</CardContent>
					<CardFooter>
						<Button type="submit" className="w-full" disabled={submitting}>
							{submitting ? feedback.submitLoading : feedback.submitButton}
						</Button>
					</CardFooter>
				</form>
			</Card>
		</div>
	);
}
