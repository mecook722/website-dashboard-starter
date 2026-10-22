export const validation = {
	required: "This field is required",
	email: {
		invalid: "Enter a valid email address",
	},
	password: {
		tooShort: "Password must be at least 8 characters",
	},
	generic: {
		tooLong: "This value is too long",
		invalidFormat: "Invalid format",
	},
} as const;
