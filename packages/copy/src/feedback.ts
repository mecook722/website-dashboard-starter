// UI strings for the canonical /feedback example feature. Developer-owned
// structural text (labels, placeholders, button states, result messages) that
// changes only with a code deploy — this is the `packages/copy` side of the
// copy-vs-CMS boundary. Editor-owned marketing/content strings would live in
// Payload instead.
export const feedback = {
	title: "Send us feedback",
	description: "Tell us what's working and what isn't. We read every message.",
	fields: {
		message: {
			label: "Your feedback",
			placeholder: "What's on your mind?",
		},
		rating: {
			label: "Rating (optional)",
			placeholder: "1–5",
			hint: "Optional: how happy are you, from 1 to 5?",
		},
	},
	submitButton: "Send feedback",
	submitLoading: "Sending…",
	success: {
		title: "Thanks for your feedback",
		description: "We've received it. You'll get an acknowledgment shortly.",
		again: "Send more feedback",
	},
	errors: {
		// User-correctable input problem (surfaced from a ValidationError result).
		validation: "Please add a message (and a rating between 1 and 5, if you set one).",
		// Generic fallback for an unexpected server failure (InternalError result).
		generic: "Something went wrong sending your feedback. Please try again.",
	},
} as const;
