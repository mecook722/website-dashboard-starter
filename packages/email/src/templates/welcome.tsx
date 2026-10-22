import {
	Body,
	Button,
	Container,
	Head,
	Heading,
	Html,
	Preview,
	Section,
	Text,
} from "@react-email/components";

interface WelcomeEmailProps {
	name: string;
	loginUrl?: string;
}

export function WelcomeEmail({
	name,
	loginUrl = "http://localhost:3000/login",
}: WelcomeEmailProps) {
	return (
		<Html>
			<Head />
			<Preview>Welcome to the platform</Preview>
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
						<Heading style={{ fontSize: "32px", fontWeight: "bold", marginTop: "48px" }}>
							Welcome, {name}!
						</Heading>
						<Text style={{ fontSize: "16px", lineHeight: "26px" }}>
							Thanks for signing up. You can now log in and start using the platform.
						</Text>
						<Button
							href={loginUrl}
							style={{
								backgroundColor: "#000",
								borderRadius: "6px",
								color: "#fff",
								fontSize: "16px",
								fontWeight: "bold",
								textDecoration: "none",
								textAlign: "center" as const,
								display: "block",
								padding: "12px 20px",
							}}
						>
							Go to Dashboard
						</Button>
					</Section>
				</Container>
			</Body>
		</Html>
	);
}
