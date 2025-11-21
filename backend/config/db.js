import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { neon } from "@neondatabase/serverless";

// ✅ Resolve the absolute path to .env (two levels up)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

// ✅ Log to confirm .env is loaded
console.log("Loaded environment variables:");
console.log({
  PGHOST: process.env.PGHOST,
  PGDATABASE: process.env.PGDATABASE,
  PGUSER: process.env.PGUSER,
  PGPASSWORD: process.env.PGPASSWORD
});

if (!process.env.PGHOST) {
  console.error("❌ Environment variables not loaded. Check .env location or syntax.");
  process.exit(1);
}

// ✅ Build connection string safely
const connectionString = `postgresql://${process.env.PGUSER}:${process.env.PGPASSWORD}@${process.env.PGHOST}/${process.env.PGDATABASE}?sslmode=require&channel_binding=require`;

export const sql = neon(connectionString);
