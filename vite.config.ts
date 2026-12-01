/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { existsSync } from "fs";

const amplifyOutputsPath = path.resolve(__dirname, "amplify_outputs.json");
const amplifyMockPath = path.resolve(
  __dirname,
  "src/test/amplify-outputs-mock.json",
);
const needsAmplifyMock = !existsSync(amplifyOutputsPath);

// `@meeting-sdk` picks the backend. VITE_FAKE_BACKEND=1 (CI, demos) uses the
// deterministic in-browser fake; anything else uses Amazon Chime + Amplify.
const useFakeSdk = process.env.VITE_FAKE_BACKEND === "1";
const meetingSdkPath = path.resolve(
  __dirname,
  useFakeSdk ? "src/sdk/fake/index.tsx" : "src/sdk/chime/index.tsx",
);

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    // By default, Vite doesn't include shims for NodeJS/
    // necessary for chime lib to work
    global: {},
  },
  resolve: {
    alias: {
      "@meeting-sdk": meetingSdkPath,
      ...(needsAmplifyMock
        ? { "../../../amplify_outputs.json": amplifyMockPath }
        : {}),
    },
  },
  test: {
    alias: {
      // Unit tests always run against the fake SDK.
      "@meeting-sdk": path.resolve(__dirname, "src/sdk/fake/index.tsx"),
      "../../../amplify_outputs.json": amplifyMockPath,
    },
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "istanbul",
      reporter: ["text", "json", "html", "json-summary"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/test/**",
        "src/vite-env.d.ts",
        "src/main.tsx",
      ],
      thresholds: {
        branches: 90,
        functions: 90,
        lines: 90,
        statements: 90,
      },
    },
  },
});
