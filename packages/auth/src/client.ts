import { emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

// Prefer the explicit override (required when the browser app and the auth server are
// different origins, e.g. admin → web). Otherwise use the browser's own origin so a
// production build never ships auth calls to a hardcoded localhost; undefined on the
// server lets better-auth fall back to a relative path.
const baseURL =
	process.env.NEXT_PUBLIC_BETTER_AUTH_URL ||
	(typeof window !== "undefined" ? window.location.origin : undefined);

export const authClient = createAuthClient({ baseURL, plugins: [emailOTPClient()] });

// `emailOtp` (send/verify OTP) and `signIn.emailOtp` come from the emailOTP client plugin. There's
// no password sign-up: verifying an OTP for a new email creates the account (see server.ts).
export const { signIn, signOut, useSession, emailOtp } = authClient;
