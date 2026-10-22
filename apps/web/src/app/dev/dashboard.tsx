"use client";

import { Button } from "@repo/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@repo/ui/components/card";
import { useState } from "react";

interface Service {
	name: string;
	category: "core" | "integrated";
	enabled: boolean;
	placeholder?: boolean;
	production: string;
	fallback: string;
	detail: string;
	envVars?: string[];
	localUrl?: string | null;
	docLink: string | null;
}

interface DevDashboardProps {
	services: Service[];
	coreServices: Service[];
	integratedServices: Service[];
	enabledCount: number;
	totalCount: number;
	mode: string;
	nodeVersion: string;
	secretProvider: string;
	secretEnv: string;
}

export function DevDashboard({
	coreServices,
	integratedServices,
	enabledCount,
	totalCount,
	mode,
	nodeVersion,
	secretProvider,
	secretEnv,
}: DevDashboardProps) {
	const [expandedService, setExpandedService] = useState<string | null>(null);

	return (
		<div className="min-h-screen bg-background">
			{/* Header */}
			<header className="border-b bg-card">
				<div className="flex items-center justify-between px-6 py-4">
					<div>
						<h1 className="text-xl font-bold">Dev Status</h1>
						<p className="text-sm text-muted-foreground">
							Service health and configuration overview
						</p>
					</div>
					<div className="flex items-center gap-3">
						<span
							className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
								mode === "Core"
									? "bg-amber-500/10 text-amber-500"
									: "bg-green-500/10 text-green-500"
							}`}
						>
							<span
								className={`h-2 w-2 rounded-full ${
									mode === "Core" ? "bg-amber-500" : "bg-green-500"
								}`}
							/>
							{mode} Mode
						</span>
						<span className="text-xs text-muted-foreground">
							{enabledCount}/{totalCount} active
						</span>
					</div>
				</div>
			</header>

			<main className="mx-auto max-w-5xl p-6 space-y-8">
				{/* Quick stats */}
				<div className="grid grid-cols-2 md:grid-cols-5 gap-4">
					<StatCard
						label="Mode"
						value={mode}
						sub={mode === "Core" ? "Minimal deps" : "Full stack"}
					/>
					<StatCard label="Services" value={`${enabledCount}/${totalCount}`} sub="active" />
					<StatCard label="Secrets" value={secretProvider} sub={`env: ${secretEnv}`} />
					<StatCard label="Node" value={nodeVersion} sub="runtime" />
					<StatCard label="Framework" value="Next.js 16" sub="Turbopack" />
				</div>

				{/* Core services */}
				<section>
					<h2 className="text-lg font-semibold mb-3">Core Services</h2>
					<p className="text-sm text-muted-foreground mb-4">
						Required for the app to run. These must always be configured.
					</p>
					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						{coreServices.map((service) => (
							<ServiceCard
								key={service.name}
								service={service}
								expanded={expandedService === service.name}
								onToggle={() =>
									setExpandedService(expandedService === service.name ? null : service.name)
								}
							/>
						))}
					</div>
				</section>

				{/* Integrated services */}
				<section>
					<h2 className="text-lg font-semibold mb-3">Integration Services</h2>
					<p className="text-sm text-muted-foreground mb-4">
						Optional. Each has a production implementation and a local fallback. Enable by setting
						the required environment variables.
					</p>
					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						{integratedServices.map((service) => (
							<ServiceCard
								key={service.name}
								service={service}
								expanded={expandedService === service.name}
								onToggle={() =>
									setExpandedService(expandedService === service.name ? null : service.name)
								}
							/>
						))}
					</div>
				</section>

				{/* Docker quickstart */}
				<section>
					<Card>
						<CardHeader>
							<CardTitle className="text-base">Enable Local Services</CardTitle>
							<CardDescription>
								Run the kickoff script with flags to enable local services
							</CardDescription>
						</CardHeader>
						<CardContent className="space-y-3">
							<div className="rounded-md bg-muted p-4 font-mono text-sm space-y-1">
								<p className="text-muted-foreground"># Enable everything</p>
								<p>bun run kickoff --all</p>
								<p className="text-muted-foreground mt-2"># Pick specific services</p>
								<p>bun run kickoff --cloudflare --email</p>
								<p className="text-muted-foreground mt-2"># Available flags</p>
								<p>--cloudflare Wrangler local R2 storage + Queues</p>
								<p>--email Mailpit (SMTP on :1025, UI on :8025)</p>
								<p>--all Enable all optional services</p>
								<p className="text-muted-foreground mt-2"># Without --cloudflare:</p>
								<p className="text-muted-foreground">Storage → local filesystem (./uploads/)</p>
								<p className="text-muted-foreground">Jobs → inline execution</p>
							</div>
						</CardContent>
					</Card>
				</section>
			</main>
		</div>
	);
}

function StatCard({ label, value, sub }: { label: string; value: string; sub: string }) {
	return (
		<Card>
			<CardContent className="p-4">
				<p className="text-xs text-muted-foreground">{label}</p>
				<p className="text-xl font-bold mt-1">{value}</p>
				<p className="text-xs text-muted-foreground">{sub}</p>
			</CardContent>
		</Card>
	);
}

function ServiceCard({
	service,
	expanded,
	onToggle,
}: {
	service: Service;
	expanded: boolean;
	onToggle: () => void;
}) {
	return (
		<Card
			className={`cursor-pointer transition-colors ${
				service.enabled ? "border-green-500/30" : "border-border"
			}`}
			onClick={onToggle}
		>
			<CardContent className="p-4">
				<div className="flex items-start justify-between">
					<div className="flex items-center gap-2">
						<span
							className={`h-2.5 w-2.5 rounded-full ${
								service.enabled ? "bg-green-500" : "bg-muted-foreground/40"
							}`}
						/>
						<span className="font-medium">{service.name}</span>
					</div>
					<span
						className={`text-xs font-medium px-2 py-0.5 rounded-full ${
							service.enabled ? "bg-green-500/10 text-green-500" : "bg-amber-500/10 text-amber-500"
						}`}
					>
						{service.enabled ? service.production : service.fallback}
					</span>
				</div>

				<p className="text-xs text-muted-foreground mt-2">{service.detail}</p>

				{service.placeholder && (
					<p className="text-xs text-amber-500 mt-1">
						⚠ Placeholder value detected — ignored. Set a real value to enable.
					</p>
				)}

				{expanded && (
					<div className="mt-3 pt-3 border-t space-y-2">
						{service.envVars && (
							<div>
								<p className="text-xs font-medium mb-1">Required env vars:</p>
								<div className="flex flex-wrap gap-1">
									{service.envVars.map((v) => (
										<code key={v} className="text-xs bg-muted px-1.5 py-0.5 rounded">
											{v}
										</code>
									))}
								</div>
							</div>
						)}
						{service.localUrl && !service.enabled && (
							<div>
								<p className="text-xs font-medium mb-1">Local alternative:</p>
								<p className="text-xs text-muted-foreground">{service.localUrl}</p>
							</div>
						)}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
