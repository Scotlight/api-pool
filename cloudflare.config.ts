import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "gemini-api-pool",
		compatibilityDate: "2025-01-01",
		entrypoint: "src/index.js",
		env: {
			MAX_RETRIES: bindings.text("8"),
			RPM_COOLDOWN_MS: bindings.text("60000"),
			SERVER_ERROR_COOLDOWN_MS: bindings.text("30000"),
			DB: bindings.d1({
				name: "gemini-pool-db",
				id: "3ab37eec-cb10-4bbc-9327-3ffed0d0aa34",
			}),
		},
	},
});
