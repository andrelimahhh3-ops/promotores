import type { Express, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { ocAnswers, ocEvidence, ocFindings, ocRuns } from "../drizzle/schema";
import { resolveOrbitUser } from "./auth";
import { getDb } from "./db";
import { storageGetSignedUrl } from "./storage";

export function registerEvidenceRoutes(app: Express) {
  app.get("/api/evidence/:id", async (req: Request, res: Response) => {
    try {
      const user = await resolveOrbitUser(req);
      if (!user) return res.status(401).json({ error: "Autenticação necessária." });
      const db = await getDb();
      if (!db) return res.status(503).json({ error: "Banco de dados indisponível." });
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1) return res.status(404).end();
      const rows = await db.select().from(ocEvidence).where(eq(ocEvidence.id, id)).limit(1);
      const evidence = rows[0];
      if (!evidence) return res.status(404).end();
      let ownerId: number | undefined;
      if (evidence.targetKind === "finding") {
        const parent = await db.select({ userId: ocFindings.userId }).from(ocFindings).where(eq(ocFindings.id, evidence.targetId)).limit(1);
        ownerId = parent[0]?.userId;
      } else {
        const parent = await db.select({ userId: ocRuns.userId }).from(ocAnswers).innerJoin(ocRuns, eq(ocAnswers.runId, ocRuns.id)).where(eq(ocAnswers.id, evidence.targetId)).limit(1);
        ownerId = parent[0]?.userId;
      }
      const canView = user.role === "administrator" || user.role === "supervisor" || user.id === ownerId;
      if (!canView) return res.status(403).json({ error: "Sem permissão para acessar esta evidência." });
      const signedUrl = await storageGetSignedUrl(evidence.storageKey);
      const response = await fetch(signedUrl);
      if (!response.ok) return res.status(502).json({ error: "Não foi possível carregar a evidência." });
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > 10 * 1024 * 1024) return res.status(413).end();
      res.setHeader("Content-Type", evidence.mimeType);
      res.setHeader("Content-Length", String(bytes.length));
      res.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(evidence.fileName)}`);
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");
      return res.status(200).send(bytes);
    } catch {
      return res.status(500).json({ error: "Falha ao entregar evidência." });
    }
  });
}
