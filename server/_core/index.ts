import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../routers";
import { registerEvidenceRoutes } from "../evidenceRoutes";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";

async function startServer() {
  const app = express();
  const server = createServer(app);
  app.use(express.json({ limit: "12mb" }));
  app.use(express.urlencoded({ limit: "1mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok", app: "OrbitCheck" }));
  app.use("/api/trpc", (req, res, next) => {
    if (req.method !== "GET" && req.get("x-orbitcheck-request") !== "1") {
      return res.status(403).json({ error: "Requisição inválida." });
    }
    next();
  });
  registerEvidenceRoutes(app);
  app.use("/api/trpc", createExpressMiddleware({ router: appRouter, createContext }));
  if (process.env.NODE_ENV === "development") await setupVite(app, server);
  else serveStatic(app);

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", error => { console.error("Server failed:", error.message); process.exit(1); });
  server.listen(port, "0.0.0.0", () => console.log(`OrbitCheck listening on port ${port}`));
}

startServer().catch(error => { console.error(error); process.exit(1); });
