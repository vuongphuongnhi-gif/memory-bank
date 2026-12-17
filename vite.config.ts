import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// GitHub Pages serves the app from /<repo-name>/, so assets need that prefix in production.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === "build" ? "/memory-bank/" : "/",
  test: { environment: "node" },
}));
