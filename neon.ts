import { defineConfig } from "@neon/config/v1";

// Dawa Setu on Neon. The website stays on Vercel; Neon holds the government data and the anonymous check counts.
// Nothing about a user (name, photo, message, phone, IP) is ever written here.
const origins = ["https://dawa-setu-two.vercel.app", "http://localhost:5173"];

export default defineConfig({
  preview: { realtime: { allowedOrigins: origins } },
  auth: false,
  aiGateway: true,
  functions: {
    data: {
      name: "Dawa Setu data API",
      source: "./database/data.ts",
      env: { NEON_REALTIME_SECRET: { value: process.env.NEON_REALTIME_SECRET, required: true } },
    },
  },
  buckets: {
    // The official government PDFs the verdicts cite, readable by anyone (judges, pharmacists) without a GitHub login.
    notices: { access: "public_read" },
  },
  branch: (branch) => (branch.isDefault || branch.exists ? {} : { ttl: "7d" }),
});
