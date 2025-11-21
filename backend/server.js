import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";

import productRoutes from "./routes/productRoutes.js";
import { sql } from "./config/db.js";
import { aj } from "./lib/arcjet.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const __dirname = path.resolve();

app.use(express.json());
app.use(cors());
app.use(
  helmet({
    contentSecurityPolicy: false,
  })
); // helmet is a security middleware that helps you protect your app by setting various HTTP headers
app.use(morgan("dev")); // log the requests

// apply arcjet rate-limit to all routes
app.use(async (req, res, next) => {
  try {
    // ✅ Skip Arcjet completely in development
    if (process.env.ARCJET_ENV === "development") {
      console.log("🧩 Skipping Arcjet (development mode)");
      return next();
    }

    // ✅ Run Arcjet protection
    const decision = await aj.protect(req, { requested: 1 });

    // 🪵 Log detailed decision info
    console.log("🔍 Arcjet decision:", {
      path: req.path,
      method: req.method,
      isDenied: decision.isDenied(),
      reason: decision.reason?.code || "none",
      results: decision.results.map(r => ({
        name: r.name,
        isBot: r.reason.isBot(),
        isRateLimit: r.reason.isRateLimit?.(),
        isSpoofed: r.reason.isSpoofed?.()
      }))
    });

    // ✅ Handle denial cases
    if (decision.isDenied()) {
      if (decision.reason.isRateLimit()) {
        console.warn("⚠️ Rate limit triggered for", req.path);
        return res.status(429).json({ error: "Too Many Requests" });
      } else if (decision.reason.isBot()) {
        console.warn("🤖 Bot access denied for", req.path);
        return res.status(403).json({ error: "Bot access denied" });
      } else {
        console.warn("⛔ Access forbidden for", req.path);
        return res.status(403).json({ error: "Forbidden" });
      }
    }

    // ✅ Handle spoofed bots
    if (
      decision.results.some(
        (r) => r.reason.isBot() && r.reason.isSpoofed()
      )
    ) {
      console.warn("🚨 Spoofed bot detected for", req.path);
      return res.status(403).json({ error: "Spoofed bot detected" });
    }

    next();
  } catch (error) {
    console.error("💥 Arcjet error:", error);
    next(error);
  }
});


app.use("/api/products", productRoutes);

if (process.env.NODE_ENV === "production") {
  // server our react app
  app.use(express.static(path.join(__dirname, "/frontend/dist")));

  app.get("*", (req, res) => {
    res.sendFile(path.resolve(__dirname, "frontend", "dist", "index.html"));
  });
}

async function initDB() {
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS products (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        image VARCHAR(255) NOT NULL,
        price DECIMAL(10, 2) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;

    console.log("Database initialized successfully");
  } catch (error) {
    console.log("Error initDB", error);
  }
}

initDB().then(() => {
  app.listen(PORT, () => {
    console.log("Server is running on port " + PORT);
  });
});
