import config from "@payload-config";
import "@payloadcms/next/css";
import { RootLayout, handleServerFunctions } from "@payloadcms/next/layouts";
import type { ServerFunctionClient } from "payload";
import type React from "react";
import { importMap } from "./admin/importMap.js";
import "./custom.scss";

type Args = {
	children: React.ReactNode;
};

// Payload's admin server actions require the "use server" directive on a real
// function body, so keep this a function expression (not an arrow) — that's why
// the useArrowFunction lint is suppressed here.
// biome-ignore lint/complexity/useArrowFunction: "use server" must live on a function body
const serverFunction: ServerFunctionClient = async function (args) {
	"use server";
	return handleServerFunctions({
		...args,
		config,
		importMap,
	});
};

const Layout = ({ children }: Args) => (
	<RootLayout config={config} importMap={importMap} serverFunction={serverFunction}>
		{children}
	</RootLayout>
);

export default Layout;
