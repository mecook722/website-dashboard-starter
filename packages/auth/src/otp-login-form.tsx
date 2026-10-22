"use client";

import { emailOtp, signIn } from "@repo/auth/client";
import { auth, forms } from "@repo/copy";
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
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type OtpStep = "request" | "verify";

/**
 * Shared OTP sign-in flow, used by every surface's own `/login` page (web, admin, ...). Each
 * surface passes its own `redirectTo` (already sanitized via `safeRedirect`) and decides whether
 * to show the "create one" link — admin has no registration flow of its own, since admins are
 * promoted existing users, not signed up directly.
 */
export function OtpLoginForm({
	redirectTo = "/dashboard",
	showRegisterLink = true,
}: {
	// Already sanitized server-side by `safeRedirect` — a same-origin path or a trusted absolute URL.
	redirectTo?: string;
	showRegisterLink?: boolean;
}) {
	const router = useRouter();
	const [otpStep, setOtpStep] = useState<OtpStep>("request");
	const [email, setEmail] = useState("");
	const [code, setCode] = useState("");
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(false);

	// Cross-origin targets (e.g. the admin app) need a full navigation; same-origin paths use the
	// router. `redirectTo` is already allowlist-validated, so this can't bounce off-origin.
	function goToDestination() {
		if (/^https?:\/\//i.test(redirectTo)) {
			window.location.href = redirectTo;
		} else {
			router.push(redirectTo);
		}
	}

	function changeEmail() {
		setError("");
		setOtpStep("request");
		setCode("");
	}

	async function handleSendCode(e: React.FormEvent) {
		e.preventDefault();
		setError("");
		setLoading(true);
		try {
			const result = await emailOtp.sendVerificationOtp({ email, type: "sign-in" });
			if (result.error) {
				setError(result.error.message || auth.otp.errors.sendFailed);
			} else {
				setOtpStep("verify");
			}
		} catch {
			setError(auth.otp.errors.sendFailed);
		} finally {
			setLoading(false);
		}
	}

	async function handleVerifyCode(e: React.FormEvent) {
		e.preventDefault();
		setError("");
		setLoading(true);
		try {
			const result = await signIn.emailOtp({ email, otp: code });
			if (result.error) {
				setError(result.error.message || auth.otp.errors.invalidCode);
			} else {
				goToDestination();
			}
		} catch {
			setError(auth.otp.errors.generic);
		} finally {
			setLoading(false);
		}
	}

	const errorBanner = error ? (
		<div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
	) : null;

	// ── Verify step ───────────────────────────────────────────────────
	if (otpStep === "verify") {
		return (
			<Card className="w-full max-w-md">
				<CardHeader className="text-center">
					<CardTitle className="text-2xl">{auth.signIn.title}</CardTitle>
					<CardDescription>
						{auth.otp.codeSentTo} {email}
					</CardDescription>
				</CardHeader>
				<form onSubmit={handleVerifyCode}>
					<CardContent className="flex flex-col gap-4">
						{errorBanner}
						<div className="flex flex-col gap-2">
							<Label htmlFor="code">{auth.otp.codeLabel}</Label>
							<Input
								id="code"
								name="code"
								type="text"
								inputMode="numeric"
								autoComplete="one-time-code"
								placeholder={auth.otp.codePlaceholder}
								value={code}
								onChange={(e) => setCode(e.target.value)}
								required
							/>
						</div>
					</CardContent>
					<CardFooter className="flex flex-col gap-3">
						<Button type="submit" className="w-full" disabled={loading}>
							{loading ? auth.otp.verifyLoading : auth.otp.verifyButton}
						</Button>
						<button
							type="button"
							className="text-sm text-muted-foreground underline"
							onClick={changeEmail}
						>
							{auth.otp.changeEmail}
						</button>
					</CardFooter>
				</form>
			</Card>
		);
	}

	// ── Request step ──────────────────────────────────────────────────
	return (
		<Card className="w-full max-w-md">
			<CardHeader className="text-center">
				<CardTitle className="text-2xl">{auth.signIn.title}</CardTitle>
				<CardDescription>{auth.otp.requestDescription}</CardDescription>
			</CardHeader>
			<form onSubmit={handleSendCode}>
				<CardContent className="flex flex-col gap-4">
					{errorBanner}
					<div className="flex flex-col gap-2">
						<Label htmlFor="email">{forms.fields.email.label}</Label>
						<Input
							id="email"
							name="email"
							type="email"
							placeholder={forms.fields.email.placeholder}
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							required
						/>
					</div>
				</CardContent>
				<CardFooter className="flex flex-col gap-3">
					<Button type="submit" className="w-full" disabled={loading}>
						{loading ? auth.otp.sendCodeLoading : auth.otp.sendCodeButton}
					</Button>
					{showRegisterLink && (
						<p className="text-sm text-muted-foreground">
							{auth.signIn.noAccount}{" "}
							<Link href="/register" className="text-primary underline">
								{auth.signIn.createOne}
							</Link>
						</p>
					)}
				</CardFooter>
			</form>
		</Card>
	);
}
