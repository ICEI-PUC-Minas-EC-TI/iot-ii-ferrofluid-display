import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// https://vite.dev/config/
export default defineConfig({
	plugins: [react(), tailwindcss()],
	server: {
		// Em bind mounts (Docker) os eventos de arquivo não chegam; o Compose liga o polling.
		watch: process.env.VITE_USE_POLLING ? { usePolling: true, interval: 300 } : undefined,
	},
	test: {
		environment: "jsdom",
		setupFiles: "./src/test/setup.ts",
		globals: true,
	},
});
