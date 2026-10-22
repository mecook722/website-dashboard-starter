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

type Step = "form" | "verify";

export function RegisterForm({
	redirectTo = "/dashboard",
}: {
	// Already sanitized server-side by `safeRedirect` — a same-origin path or a trusted absolute URL.
	redirectTo?: string;
}) {
	const router = useRouter();
	const [step, setStep] = useState<Step>("form");
	const [name, setName] = useState("");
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

	async function handleRegister(e: React.FormEvent) {
		e.preventDefault();
		setError("");
		setLoading(true);
		try {
			// Just sends the code — no account exists yet. The account is created in `handleVerify`,
			// in the same call that verifies the code (`signIn.emailOtp` with `name`; see
			// packages/auth/src/server.ts's `disableSignUp: false`).
			const result = await emailOtp.sendVerificationOtp({ email, type: "sign-in" });
			if (result.error) {
				setError(result.error.message || auth.register.errors.registrationFailed);
			} else {
				setStep("verify");
			}
		} catch {
			setError(auth.register.errors.generic);
		} finally {
			setLoading(false);
		}
	}

	async function handleVerify(e: React.FormEvent) {
		e.preventDefault();
		setError("");
		setLoading(true);
		try {
			// Verifying the OTP for this (new) email both creates the account — using the `name`
			// collected above — and opens a session, in one call. No separate sign-up step.
			const result = await signIn.emailOtp({ email, otp: code, name });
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

	if (step === "verify") {
		return (
			<Card className="w-full max-w-md">
				<CardHeader className="text-center">
					<CardTitle className="text-2xl">{auth.otp.verifyTitle}</CardTitle>
					<CardDescription>{auth.otp.verifyDescription}</CardDescription>
				</CardHeader>
				<form onSubmit={handleVerify}>
					<CardContent className="flex flex-col gap-4">
						{errorBanner}
						<p className="text-sm text-muted-foreground">
							{auth.otp.codeSentTo} {email}
						</p>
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
					<CardFooter>
						<Button type="submit" className="w-full" disabled={loading}>
							{loading ? auth.otp.verifyLoading : auth.otp.verifyButton}
						</Button>
					</CardFooter>
				</form>
			</Card>
		);
	}

	return (
		<Card className="w-full max-w-md">
			<CardHeader className="text-center">
				<CardTitle className="text-2xl">{auth.register.title}</CardTitle>
				<CardDescription>{auth.register.description}</CardDescription>
			</CardHeader>
			<form onSubmit={handleRegister}>
				<CardContent className="flex flex-col gap-4">
					{errorBanner}
					<div className="flex flex-col gap-2">
						<Label htmlFor="name">{forms.fields.name.label}</Label>
						<Input
							id="name"
							name="name"
							type="text"
							placeholder={forms.fields.name.placeholder}
							value={name}
							onChange={(e) => setName(e.target.value)}
							required
						/>
					</div>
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
						{loading ? auth.register.submitLoading : auth.register.submitButton}
					</Button>
					<p className="text-sm text-muted-foreground">
						{auth.register.alreadyHaveAccount}{" "}
						<Link href="/login" className="text-primary underline">
							{auth.register.signIn}
						</Link>
					</p>
				</CardFooter>
			</form>
		</Card>
	);
}
