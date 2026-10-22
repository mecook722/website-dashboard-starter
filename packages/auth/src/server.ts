import { prisma } from "@repo/db";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { toNextJsHandler } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { sendOtpEmail } from "./email";
import { resolveTrustedOrigins } from "./redirect";

// Cross-subdomain cookie support so web (e.g. example.com) and admin
// (e.g. admin.example.com) share a session. In dev both default to localhost
// and the explicit trustedOrigins list keeps requests from :3001 honored.
//
// Production env values:
//   AUTH_COOKIE_DOMAIN=.example.com                                          # leading dot required
//   AUTH_TRUSTED_ORIGINS=https://example.com,https://admin.example.com
const cookieDomain = process.env.AUTH_COOKIE_DOMAIN?.trim() || undefined;

// Shared with the post-login redirect allowlist (`safeRedirect`) so "may share the session" and
// "may receive a redirect" can never drift apart.
const trustedOrigins = resolveTrustedOrigins();

export const auth = betterAuth({
	database: prismaAdapter(prisma, {
		provider: "postgresql",
	}),
	user: {
		additionalFields: {
			// Authorization role, surfaced on `session.user.role`. `input: false` means a client
			// can NEVER set it via sign-up/update — otherwise anyone could register as an admin.
			// Promote a user server-side only (see docs/auth.md). Read via `isAdmin` (@repo/auth/roles).
			role: {
				type: "string",
				required: false,
				defaultValue: "user",
				input: false,
			},
		},
	},
	// Reject-based (429) rate limiting on the auth endpoints. Better Auth owns these routes, so its
	// native limiter guards them; app code uses @repo/ratelimit. Counters live in Postgres in
	// production (shared across instances) and in-memory in dev — same table (`RateLimit`) that
	// @repo/ratelimit's Prisma layer uses. `enabled: true` turns it on in dev too (default is
	// prod-only). customRules tighten the abuse-prone paths, including the emailOTP paths below.
	rateLimit: {
		enabled: true,
		storage: process.env.NODE_ENV === "production" ? "database" : "memory",
		window: 60,
		max: 100,
		customRules: {
			"/sign-in/email-otp": { window: 600, max: 5 },
			"/email-otp/send-verification-otp": { window: 600, max: 5 },
		},
	},
	plugins: [
		emailOTP({
			// OTP is the sole credential — there's no password. Verifying a code via
			// `signIn.emailOtp` signs in an existing user; for a new email, `disableSignUp: false`
			// means that same call creates the account too (using the `name` passed alongside the
			// OTP) and opens a session in one step, so /register never calls a separate sign-up
			// endpoint. New accounts default to the "user" role (see `role.input: false` above) —
			// promoting to admin stays a server-side-only operation (docs/auth.md), never reachable
			// through this API. All OTP mail routes through `@repo/email` (dev inbox/console in Core
			// mode). Codes are stored hashed so a DB read never yields a usable OTP.
			async sendVerificationOTP({ email, otp, type }) {
				await sendOtpEmail(email, otp, type);
			},
			otpLength: 6,
			expiresIn: 300, // 5 minutes
			storeOTP: "hashed",
			disableSignUp: false,
		}),
	],
	session: {
		expiresIn: 60 * 60 * 24 * 7, // 7 days
		updateAge: 60 * 60 * 24, // 1 day
	},
	advanced: cookieDomain
		? { crossSubDomainCookies: { enabled: true, domain: cookieDomain } }
		: undefined,
	trustedOrigins,
});

export const authHandler = toNextJsHandler(auth);

export type Session = typeof auth.$Infer.Session;
