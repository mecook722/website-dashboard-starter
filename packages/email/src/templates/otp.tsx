import {
	Body,
	Container,
	Head,
	Heading,
	Html,
	Preview,
	Section,
	Text,
} from "@react-email/components";

export type OtpPurpose = "sign-in" | "email-verification" | "forget-password" | "change-email";

interface OtpEmailProps {
	otp: string;
	purpose?: OtpPurpose;
}

const HEADINGS: Record<OtpPurpose, string> = {
	"sign-in": "Your sign-in code",
	"email-verification": "Verify your email",
	"forget-password": "Reset your password",
	"change-email": "Confirm your new email",
};

export function OtpEmail({ otp, purpose = "sign-in" }: OtpEmailProps) {
	const heading = HEADINGS[purpose] ?? HEADINGS["sign-in"];
	return (
		<Html>
			<Head />
			<Preview>{`${heading}: ${otp}`}</Preview>
			<Body style={{ backgroundColor: "#f6f9fc", fontFamily: "sans-serif" }}>
				<Container
					style={{
						backgroundColor: "#ffffff",
						margin: "0 auto",
						padding: "20px 0 48px",
						marginBottom: "64px",
					}}
				>
					<Section style={{ padding: "0 48px" }}>
						<Heading style={{ fontSize: "24px", fontWeight: "bold", marginTop: "40px" }}>
							{heading}
						</Heading>
						<Text style={{ fontSize: "16px", lineHeight: "26px" }}>
							Enter this code to continue. It expires in 5 minutes.
						</Text>
						{/* The code is rendered as plain digits so the local dev inbox + e2e can read it. */}
						<Text
							style={{
								fontSize: "32px",
								fontWeight: "bold",
								letterSpacing: "8px",
								textAlign: "center" as const,
								margin: "24px 0",
							}}
						>
							{otp}
						</Text>
						<Text style={{ fontSize: "14px", lineHeight: "22px", color: "#8898aa" }}>
							If you didn't request this, you can safely ignore this email.
						</Text>
					</Section>
				</Container>
			</Body>
		</Html>
	);
}
