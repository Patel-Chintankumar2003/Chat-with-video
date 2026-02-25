import "dotenv/config";

import { createServer } from "http";
import express, { type Request, Response, NextFunction } from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import cors from "cors";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure uploads directory exists in the root
const rootUploadsDir = path.resolve(__dirname, "..", "uploads");
if (!fs.existsSync(rootUploadsDir)) {
  fs.mkdirSync(rootUploadsDir, { recursive: true });
  console.log("Created uploads directory in root:", rootUploadsDir);
}

const app = express();

// CORS setup
app.use(
  cors({
    origin: "http://localhost:5173", // Your Vite dev server URL
    credentials: true,
    methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE"],
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Serve static uploads from root
app.use("/uploads", express.static(path.resolve(__dirname, "..", "uploads")));

// Custom logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  const reqPath = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (reqPath.startsWith("/api")) {
      let logLine = `${req.method} ${reqPath} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

// Start server
(async () => {
  // Register routes
  await registerRoutes(app);

  // Create HTTP server
  const server = createServer(app);

  // Error handler
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error("🔥 Unhandled server error:", err);
    if (!res.headersSent) {
      res.status(status).json({ message });
    }
  });

  // Setup Vite (dev) or static serve (prod)
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // Start listening
  const port = parseInt(process.env.PORT || "3000", 10);
  server.listen(port, "0.0.0.0", () => {
    log(`🚀 SERVER RESTARTED AT: ${new Date().toLocaleTimeString()}`);
    log(`✅ VITE_GEMINI_API_KEY loaded: ${
        process.env.VITE_GEMINI_API_KEY ? "yes" : "no"
      }`
    );
  });
})();
