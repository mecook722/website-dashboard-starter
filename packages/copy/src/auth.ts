export const auth = {
	signIn: {
		title: "Sign In",
		noAccount: "Don't have an account?",
		createOne: "Create one",
	},
	register: {
		title: "Create Account",
		description: "Sign up to get started",
		submitButton: "Create Account",
		submitLoading: "Creating account...",
		alreadyHaveAccount: "Already have an account?",
		signIn: "Sign in",
		errors: {
			registrationFailed: "Registration failed",
			generic: "Something went wrong. Please try again.",
		},
	},
	// Email one-time-code flow, shared by sign-in and the post-registration verification step.
	otp: {
		requestDescription: "We'll email you a one-time code to sign in.",
		sendCodeButton: "Email me a code",
		sendCodeLoading: "Sending code...",
		codeLabel: "Verification code",
		codePlaceholder: "6-digit code",
		verifyButton: "Verify & continue",
		verifyLoading: "Verifying...",
		codeSentTo: "We sent a code to",
		resend: "Resend code",
		changeEmail: "Use a different email",
		verifyTitle: "Check your email",
		verifyDescription: "Enter the code we just sent to finish setting up your account.",
		errors: {
			sendFailed: "Couldn't send the code. Please try again.",
			invalidCode: "That code is invalid or expired. Please try again.",
			generic: "Something went wrong. Please try again.",
		},
	},
} as const;
