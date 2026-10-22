"use client";

import { useEffect, useState } from "react";

interface ServiceStatus {
	name: string;
	enabled: boolean;
	mode: "production" | "fallback";
	detail: string;
}

interface DevStatus {
	mode: string;
	enabledCount: number;
	totalCount: number;
	services: ServiceStatus[];
}

export function DevBanner() {
	const [status, setStatus] = useState<DevStatus | null>(null);
	const [expanded, setExpanded] = useState(false);

	useEffect(() => {
		if (process.env.NODE_ENV !== "development") return;
		fetch("/api/dev/status")
			.then((r) => r.json())
			.then(setStatus)
			.catch(() => {});
	}, []);

	if (!status) return null;

	return (
		<div
			style={{
				position: "fixed",
				top: 0,
				left: 0,
				right: 0,
				zIndex: 9999,
				fontFamily: "system-ui, -apple-system, sans-serif",
				fontSize: "12px",
			}}
		>
			{/* Summary bar */}
			<button
				type="button"
				onClick={() => setExpanded(!expanded)}
				style={{
					width: "100%",
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					gap: "8px",
					padding: "6px 12px",
					background: status.mode === "core" ? "#1a1a2e" : "#0a2a1a",
					color: "#e0e0e0",
					border: "none",
					borderBottom: "1px solid #333",
					cursor: "pointer",
				}}
			>
				<span
					style={{
						display: "inline-block",
						width: "8px",
						height: "8px",
						borderRadius: "50%",
						background: status.mode === "core" ? "#f59e0b" : "#22c55e",
					}}
				/>
				<span style={{ fontWeight: 600 }}>
					{status.mode === "core" ? "Core Mode" : "Integrated Mode"}
				</span>
				<span style={{ color: "#888" }}>
					{status.enabledCount}/{status.totalCount} services active
				</span>
				<span style={{ color: "#666", marginLeft: "4px" }}>{expanded ? "▲" : "▼"}</span>
			</button>

			{/* Expanded service list */}
			{expanded && (
				<div
					style={{
						background: "#111",
						borderBottom: "1px solid #333",
						padding: "8px 16px",
						display: "grid",
						gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
						gap: "6px",
					}}
				>
					{status.services.map((service) => (
						<div
							key={service.name}
							style={{
								display: "flex",
								alignItems: "center",
								gap: "6px",
								padding: "4px 8px",
								borderRadius: "4px",
								background: service.enabled
									? "rgba(34, 197, 94, 0.1)"
									: "rgba(255, 255, 255, 0.03)",
							}}
						>
							<span
								style={{
									display: "inline-block",
									width: "6px",
									height: "6px",
									borderRadius: "50%",
									background: service.enabled ? "#22c55e" : "#666",
								}}
							/>
							<span style={{ fontWeight: 500, color: service.enabled ? "#e0e0e0" : "#888" }}>
								{service.name}
							</span>
							<span style={{ color: service.enabled ? "#22c55e" : "#f59e0b", marginLeft: "auto" }}>
								{service.detail}
							</span>
						</div>
					))}
				</div>
			)}
		</div>
	);
}
