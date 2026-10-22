export const errors = {
	// Generic, user-safe copy for an unexpected server failure. Deliberately
	// leaks nothing about internals — the real error goes to observability.
	internal: "Something went wrong. Please try again.",
	validation: "Please check the highlighted fields and try again.",
	boundary: {
		title: "Something went wrong",
		description: "An unexpected error occurred. Try again, or reload the page.",
		retry: "Try again",
	},
} as const;
