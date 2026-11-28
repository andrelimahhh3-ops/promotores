import { randomUUID } from "node:crypto";
import { Document, HeadingLevel, ImageRun, Packer, Paragraph, TextRun } from "docx";
import { and, count, desc, eq, gte, inArray, lte } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  ocAnswers, ocChecklists, ocEvidence, ocFindings, ocQualityRatings,
  ocRuns, ocSectors, ocSessions, ocSettings, ocTaskComments, ocTasks, ocUsers,
} from "../drizzle/schema";
import { createOrbitSession, destroyOrbitSession, destroyUserSessions, passwordHash, passwordMatches } from "./auth";
import { getDb } from "./db";
import { reportDateBounds } from "./reportDates";
import { adminProcedure, managerProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { storageGetSignedUrl, storagePut } from "./storage";

const roles = ["administrator", "supervisor", "operational"] as const;
const runTypes = ["opening", "closing", "ad_hoc"] as const;
const answerTypes = ["confirmation", "conformity", "short_text", "long_text", "choice", "number", "datetime", "photo", "rating", "signature"] as const;
const answerStates = ["conform", "nonconform", "not_applicable", "no_answer"] as const;
const levels = ["low", "medium", "high", "critical"] as const;
const checklistItem = z.object({
  id: z.string().min(1).max(80),
  parentId: z.string().max(80).nullable().optional(),
  label: z.string().min(1).max(240),
  answerType: z.enum(answerTypes),
  required: z.boolean().default(false),
  allowObservation: z.boolean().default(false),
  allowPhoto: z.boolean().default(false),
  evidenceOnNonconformity: z.boolean().default(false),
  options: z.array(z.string().max(120)).max(40).default([]),
});
const answerInput = z.object({
  itemId: z.string().max(80),
  label: z.string().max(240),
  answerType: z.enum(answerTypes),
  state: z.enum(answerStates),
  value: z.string().max(12000).nullable().optional(),
  observation: z.string().max(4000).nullable().optional(),
});
const reportDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const reportFilter = z.object({
  from: reportDate.optional(),
  to: reportDate.optional(),
  userId: z.number().int().positive().optional(),
  sectorId: z.number().int().positive().optional(),
  checklistId: z.number().int().positive().optional(),
});
const photoReportFilter = reportFilter.extend({ kind: z.enum(["all", "checklist", "inspection", "nonconformity"]).default("all") });

async function requireDb() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Banco de dados indisponível." });
  return db;
}
const isManager = (role: string) => role === "administrator" || role === "supervisor";
const parseItems = (json: string) => {
  try { return z.array(checklistItem).parse(JSON.parse(json)); }
  catch { return []; }
};
const scoreDefaults = { onTime: 10, late: 5, inconclusive: 0, lateToleranceDays: 3 };
async function readSettings(db: Awaited<ReturnType<typeof getDb>>) {
  if (!db) return scoreDefaults;
  const rows = await db.select().from(ocSettings);
  const result: Record<string, number> = { ...scoreDefaults };
  for (const row of rows) {
    if (row.key in result) {
      const value = Number(row.value);
      if (Number.isFinite(value)) result[row.key] = value;
    }
  }
  return result as typeof scoreDefaults;
}

async function canViewTarget(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, user: { id: number; role: string }, kind: "finding" | "answer", targetId: number) {
  if (isManager(user.role)) return true;
  if (kind === "finding") {
    const rows = await db.select({ userId: ocFindings.userId }).from(ocFindings).where(eq(ocFindings.id, targetId)).limit(1);
    return rows[0]?.userId === user.id;
  }
  const rows = await db.select({ userId: ocRuns.userId }).from(ocAnswers).innerJoin(ocRuns, eq(ocAnswers.runId, ocRuns.id)).where(eq(ocAnswers.id, targetId)).limit(1);
  return rows[0]?.userId === user.id;
}

async function getReportData(user: { id: number; role: string }, filter: z.infer<typeof reportFilter>) {
  const db = await requireDb();
  const dates = reportDateBounds(filter);
  const clauses = [];
  if (!isManager(user.role)) clauses.push(eq(ocRuns.userId, user.id));
  if (filter.userId) clauses.push(eq(ocRuns.userId, filter.userId));
  if (filter.sectorId) clauses.push(eq(ocRuns.sectorId, filter.sectorId));
  if (filter.checklistId) clauses.push(eq(ocRuns.checklistId, filter.checklistId));
  if (dates.from) clauses.push(gte(ocRuns.startedAt, dates.from));
  if (dates.to) clauses.push(lte(ocRuns.startedAt, dates.to));
  const runs = await db.select({
    id: ocRuns.id, checklistId: ocRuns.checklistId, userId: ocRuns.userId,
    sectorId: ocRuns.sectorId, runType: ocRuns.runType, status: ocRuns.status,
    snapshotJson: ocRuns.snapshotJson, startedAt: ocRuns.startedAt, completedAt: ocRuns.completedAt,
    checklistTitle: ocChecklists.title, userName: ocUsers.displayName, sectorName: ocSectors.name,
  }).from(ocRuns)
    .leftJoin(ocChecklists, eq(ocRuns.checklistId, ocChecklists.id))
    .leftJoin(ocUsers, eq(ocRuns.userId, ocUsers.id))
    .leftJoin(ocSectors, eq(ocRuns.sectorId, ocSectors.id))
    .where(clauses.length ? and(...clauses) : undefined)
    .orderBy(desc(ocRuns.startedAt)).limit(100);
  const runIds = runs.map(r => r.id);
  const answers = runIds.length ? await db.select().from(ocAnswers).where(inArray(ocAnswers.runId, runIds)).orderBy(ocAnswers.id) : [];
  const answerIds = answers.map(a => a.id);
  const evidence = answerIds.length ? await db.select().from(ocEvidence).where(and(eq(ocEvidence.targetKind, "answer"), inArray(ocEvidence.targetId, answerIds))) : [];
  const byRun = new Map<number, typeof answers>();
  for (const answer of answers) byRun.set(answer.runId, [...(byRun.get(answer.runId) ?? []), answer]);
  const byAnswer = new Map<number, typeof evidence>();
  for (const item of evidence) byAnswer.set(item.targetId, [...(byAnswer.get(item.targetId) ?? []), item]);
  return runs.map(run => ({
    ...run,
    answers: (byRun.get(run.id) ?? []).map(a => ({ ...a, photos: (byAnswer.get(a.id) ?? []).map(e => ({ id: e.id, fileName: e.fileName, caption: e.caption, markJson: e.markJson, url: `/api/evidence/${e.id}` })) })),
  }));
}

async function getPhotoData(user: { id: number; role: string }, filter: z.infer<typeof photoReportFilter>) {
  const db = await requireDb();
  const dates = reportDateBounds(filter);
  const result: Array<{
    id: number; targetKind: "finding" | "answer"; recordType: "checklist" | "inspection" | "nonconformity";
    fileName: string; mimeType: string; caption: string | null; markJson: string | null; createdAt: Date;
    url: string; ownerName: string; sectorName: string | null; checklistTitle: string | null;
    recordTitle: string | null; itemLabel: string | null; observation: string | null;
  }> = [];
  const wantsChecklist = filter.kind === "all" || filter.kind === "checklist";
  const wantsFindings = !filter.checklistId && (filter.kind === "all" || filter.kind === "inspection" || filter.kind === "nonconformity");

  if (wantsChecklist) {
    const clauses = [eq(ocEvidence.targetKind, "answer")];
    if (!isManager(user.role)) clauses.push(eq(ocRuns.userId, user.id));
    if (filter.userId) clauses.push(eq(ocRuns.userId, filter.userId));
    if (filter.sectorId) clauses.push(eq(ocRuns.sectorId, filter.sectorId));
    if (filter.checklistId) clauses.push(eq(ocRuns.checklistId, filter.checklistId));
    if (dates.from) clauses.push(gte(ocEvidence.createdAt, dates.from));
    if (dates.to) clauses.push(lte(ocEvidence.createdAt, dates.to));
    const rows = await db.select({
      id: ocEvidence.id, targetKind: ocEvidence.targetKind, fileName: ocEvidence.fileName,
      mimeType: ocEvidence.mimeType, caption: ocEvidence.caption, markJson: ocEvidence.markJson,
      createdAt: ocEvidence.createdAt, ownerName: ocUsers.displayName, sectorName: ocSectors.name,
      checklistTitle: ocChecklists.title, itemLabel: ocAnswers.label, observation: ocAnswers.observation,
    }).from(ocEvidence)
      .innerJoin(ocAnswers, eq(ocEvidence.targetId, ocAnswers.id))
      .innerJoin(ocRuns, eq(ocAnswers.runId, ocRuns.id))
      .leftJoin(ocUsers, eq(ocRuns.userId, ocUsers.id))
      .leftJoin(ocSectors, eq(ocRuns.sectorId, ocSectors.id))
      .leftJoin(ocChecklists, eq(ocRuns.checklistId, ocChecklists.id))
      .where(and(...clauses));
    result.push(...rows.map(row => ({
      ...row, targetKind: "answer" as const, recordType: "checklist" as const,
      url: `/api/evidence/${row.id}`, ownerName: row.ownerName ?? "—",
      recordTitle: row.checklistTitle, itemLabel: row.itemLabel, observation: row.observation,
    })));
  }

  if (wantsFindings) {
    const clauses = [eq(ocEvidence.targetKind, "finding")];
    if (!isManager(user.role)) clauses.push(eq(ocFindings.userId, user.id));
    if (filter.userId) clauses.push(eq(ocFindings.userId, filter.userId));
    if (filter.sectorId) clauses.push(eq(ocFindings.sectorId, filter.sectorId));
    if (filter.kind === "inspection" || filter.kind === "nonconformity") clauses.push(eq(ocFindings.kind, filter.kind));
    if (dates.from) clauses.push(gte(ocEvidence.createdAt, dates.from));
    if (dates.to) clauses.push(lte(ocEvidence.createdAt, dates.to));
    const rows = await db.select({
      id: ocEvidence.id, targetKind: ocEvidence.targetKind, fileName: ocEvidence.fileName,
      mimeType: ocEvidence.mimeType, caption: ocEvidence.caption, markJson: ocEvidence.markJson,
      createdAt: ocEvidence.createdAt, ownerName: ocUsers.displayName, sectorName: ocSectors.name,
      findingKind: ocFindings.kind, recordTitle: ocFindings.title, itemLabel: ocFindings.location,
      observation: ocFindings.observation,
    }).from(ocEvidence)
      .innerJoin(ocFindings, eq(ocEvidence.targetId, ocFindings.id))
      .leftJoin(ocUsers, eq(ocFindings.userId, ocUsers.id))
      .leftJoin(ocSectors, eq(ocFindings.sectorId, ocSectors.id))
      .where(and(...clauses));
    result.push(...rows.map(row => ({
      ...row, targetKind: "finding" as const, recordType: row.findingKind,
      url: `/api/evidence/${row.id}`, ownerName: row.ownerName ?? "—",
      checklistTitle: null, itemLabel: row.itemLabel, observation: row.observation,
    })));
  }

  return result.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export const orbitcheckRouter = router({
  setup: router({
    status: publicProcedure.query(async () => {
      const db = await requireDb();
      const rows = await db.select({ total: count() }).from(ocUsers);
      return { needsAdministrator: Number(rows[0]?.total ?? 0) === 0 };
    }),
    createAdministrator: publicProcedure.input(z.object({
      username: z.string().trim().regex(/^[a-zA-Z0-9._-]{3,48}$/),
      displayName: z.string().trim().min(2).max(120),
      password: z.string().min(12).max(128),
    })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const lockValue = randomUUID();
      try {
        const created = await db.transaction(async tx => {
          // A unique row serializes concurrent first-admin attempts. The row lock is held until commit.
          await tx.insert(ocSettings).values({ key: "bootstrap_lock", value: lockValue }).onDuplicateKeyUpdate({ set: { value: lockValue } });
          const existing = await tx.select({ id: ocUsers.id }).from(ocUsers).limit(1);
          if (existing.length) throw new TRPCError({ code: "FORBIDDEN", message: "A configuração inicial já foi concluída." });
          const hash = await passwordHash(input.password);
          await tx.insert(ocUsers).values({ username: input.username.toLowerCase(), displayName: input.displayName, passwordHash: hash, role: "administrator" });
          await tx.insert(ocSettings).values({ key: "setup_complete", value: "true" }).onDuplicateKeyUpdate({ set: { value: "true" } });
          const rows = await tx.select().from(ocUsers).where(eq(ocUsers.username, input.username.toLowerCase())).limit(1);
          return rows[0];
        });
        if (!created) throw new Error("Não foi possível criar o administrador inicial.");
        await createOrbitSession(created.id, ctx.res);
        return { id: created.id, username: created.username, displayName: created.displayName, role: created.role };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        if (String(error).toLowerCase().includes("duplicate")) throw new TRPCError({ code: "CONFLICT", message: "Este usuário já existe ou a configuração inicial já foi concluída." });
        throw error;
      }
    }),
  }),
  auth: router({
    me: publicProcedure.query(({ ctx }) => ctx.user ? ({ id: ctx.user.id, username: ctx.user.username, displayName: ctx.user.displayName, role: ctx.user.role }) : null),
    login: publicProcedure.input(z.object({ username: z.string().trim().min(1).max(48), password: z.string().min(1).max(128) })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const username = input.username.toLowerCase();
      const row = await db.select().from(ocUsers).where(eq(ocUsers.username, username)).limit(1);
      const user = row[0];
      if (!user || !user.active || !(await passwordMatches(input.password, user.passwordHash))) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Usuário ou senha inválidos." });
      }
      await db.update(ocUsers).set({ lastSignedIn: new Date() }).where(eq(ocUsers.id, user.id));
      await createOrbitSession(user.id, ctx.res);
      return { id: user.id, username: user.username, displayName: user.displayName, role: user.role };
    }),
    logout: protectedProcedure.mutation(async ({ ctx }) => {
      await destroyOrbitSession(ctx.req, ctx.res);
      return { success: true } as const;
    }),
    changePassword: protectedProcedure.input(z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(12).max(128) })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const rows = await db.select().from(ocUsers).where(eq(ocUsers.id, ctx.user.id)).limit(1);
      if (!rows[0] || !(await passwordMatches(input.currentPassword, rows[0].passwordHash))) throw new TRPCError({ code: "UNAUTHORIZED", message: "Senha atual incorreta." });
      await db.update(ocUsers).set({ passwordHash: await passwordHash(input.newPassword), updatedAt: new Date() }).where(eq(ocUsers.id, ctx.user.id));
      await destroyUserSessions(ctx.user.id);
      await createOrbitSession(ctx.user.id, ctx.res);
      return { success: true };
    }),
  }),
  dashboard: router({
    overview: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      const runRows = await db.select().from(ocRuns).orderBy(desc(ocRuns.startedAt)).limit(300);
      const visibleRuns = isManager(ctx.user.role) ? runRows : runRows.filter(r => r.userId === ctx.user.id);
      const taskRows = await db.select().from(ocTasks).orderBy(desc(ocTasks.createdAt)).limit(300);
      const visibleTasks = isManager(ctx.user.role) ? taskRows : taskRows.filter(t => t.assignedToId === ctx.user.id);
      const findingRows = await db.select().from(ocFindings).orderBy(desc(ocFindings.createdAt)).limit(100);
      const visibleFindings = isManager(ctx.user.role) ? findingRows : findingRows.filter(f => f.userId === ctx.user.id);
      const checklists = await db.select({ id: ocChecklists.id }).from(ocChecklists).where(eq(ocChecklists.active, true));
      const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
      const last7 = new Date(Date.now() - 6 * 86400000); last7.setHours(0, 0, 0, 0);
      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const day = new Date(last7); day.setDate(last7.getDate() + i);
        const count = visibleRuns.filter(r => r.status === "completed" && r.startedAt.toDateString() === day.toDateString()).length;
        return { label: day.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", ""), count };
      });
      return {
        totalRuns: visibleRuns.filter(r => r.status === "completed").length,
        monthRuns: visibleRuns.filter(r => r.status === "completed" && r.startedAt >= month).length,
        pendingTasks: visibleTasks.filter(t => t.status === "pending").length,
        openFindings: visibleFindings.filter(f => f.status !== "resolved").length,
        checklistCount: checklists.length,
        last7Days,
        recentRuns: visibleRuns.slice(0, 6),
        recentTasks: visibleTasks.filter(t => t.status === "pending").slice(0, 5),
      };
    }),
  }),
  sectors: router({
    list: protectedProcedure.query(async () => (await requireDb()).select().from(ocSectors).where(eq(ocSectors.active, true)).orderBy(ocSectors.name)),
    create: managerProcedure.input(z.object({ name: z.string().trim().min(2).max(100) })).mutation(async ({ input }) => {
      const db = await requireDb();
      try { await db.insert(ocSectors).values({ name: input.name }); }
      catch { throw new TRPCError({ code: "CONFLICT", message: "Já existe um setor com esse nome." }); }
      return { success: true };
    }),
  }),
  checklists: router({
    list: protectedProcedure.query(async () => {
      const rows = await (await requireDb()).select().from(ocChecklists).where(eq(ocChecklists.active, true)).orderBy(desc(ocChecklists.updatedAt));
      return rows.map(r => ({ ...r, items: parseItems(r.itemsJson), itemsJson: undefined }));
    }),
    save: managerProcedure.input(z.object({ id: z.number().int().positive().optional(), title: z.string().trim().min(2).max(160), description: z.string().max(4000).optional(), sectorId: z.number().int().positive().nullable().optional(), items: z.array(checklistItem).max(300) })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      if (input.id) {
        await db.update(ocChecklists).set({ title: input.title, description: input.description ?? null, sectorId: input.sectorId ?? null, itemsJson: JSON.stringify(input.items), updatedAt: new Date() }).where(eq(ocChecklists.id, input.id));
        return { id: input.id };
      }
      const inserted = await db.insert(ocChecklists).values({ title: input.title, description: input.description ?? null, sectorId: input.sectorId ?? null, itemsJson: JSON.stringify(input.items), createdBy: ctx.user.id });
      return { id: Number(inserted[0].insertId) };
    }),
    duplicate: managerProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const rows = await db.select().from(ocChecklists).where(eq(ocChecklists.id, input.id)).limit(1);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Checklist não encontrado." });
      const created = await db.insert(ocChecklists).values({ title: `${rows[0].title} — cópia`, description: rows[0].description, sectorId: rows[0].sectorId, itemsJson: rows[0].itemsJson, createdBy: ctx.user.id });
      return { id: Number(created[0].insertId) };
    }),
    archive: managerProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
      const db = await requireDb();
      await db.update(ocChecklists).set({ active: false }).where(eq(ocChecklists.id, input.id));
      return { success: true };
    }),
  }),
  runs: router({
    start: protectedProcedure.input(z.object({ checklistId: z.number().int().positive(), runType: z.enum(runTypes), sectorId: z.number().int().positive().nullable().optional() })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const rows = await db.select().from(ocChecklists).where(and(eq(ocChecklists.id, input.checklistId), eq(ocChecklists.active, true))).limit(1);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Modelo de checklist indisponível." });
      const items = parseItems(rows[0].itemsJson);
      const inserted = await db.insert(ocRuns).values({ checklistId: rows[0].id, userId: ctx.user.id, sectorId: input.sectorId ?? rows[0].sectorId, runType: input.runType, snapshotJson: JSON.stringify({ id: rows[0].id, title: rows[0].title, items }) });
      const runId = Number(inserted[0].insertId);
      if (items.length) await db.insert(ocAnswers).values(items.map(item => ({ runId, itemId: item.id, label: item.label, answerType: item.answerType, state: "no_answer" as const, value: null, observation: null })));
      return { id: runId };
    }),
    detail: protectedProcedure.input(z.object({ id: z.number().int().positive() })).query(async ({ input, ctx }) => {
      const db = await requireDb();
      const rows = await db.select({ run: ocRuns, checklistTitle: ocChecklists.title, userName: ocUsers.displayName, sectorName: ocSectors.name }).from(ocRuns)
        .leftJoin(ocChecklists, eq(ocRuns.checklistId, ocChecklists.id)).leftJoin(ocUsers, eq(ocRuns.userId, ocUsers.id)).leftJoin(ocSectors, eq(ocRuns.sectorId, ocSectors.id)).where(eq(ocRuns.id, input.id)).limit(1);
      const row = rows[0];
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Execução não encontrada." });
      if (!isManager(ctx.user.role) && row.run.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
      const answers = await db.select().from(ocAnswers).where(eq(ocAnswers.runId, input.id));
      return { ...row.run, checklistTitle: row.checklistTitle ?? "Checklist", userName: row.userName ?? "Usuário", sectorName: row.sectorName, snapshot: JSON.parse(row.run.snapshotJson), answers };
    }),
    saveAnswers: protectedProcedure.input(z.object({ runId: z.number().int().positive(), answers: z.array(answerInput).max(300) })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const rows = await db.select().from(ocRuns).where(eq(ocRuns.id, input.runId)).limit(1);
      const run = rows[0];
      if (!run) throw new TRPCError({ code: "NOT_FOUND" });
      if (!isManager(ctx.user.role) && run.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
      if (run.status !== "in_progress") throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Esta execução já foi concluída." });
      for (const a of input.answers) {
        const existing = await db.select({ id: ocAnswers.id }).from(ocAnswers).where(and(eq(ocAnswers.runId, run.id), eq(ocAnswers.itemId, a.itemId))).limit(1);
        const values = { label: a.label, answerType: a.answerType, state: a.state, value: a.value ?? null, observation: a.observation ?? null, updatedAt: new Date() };
        if (existing[0]) await db.update(ocAnswers).set(values).where(eq(ocAnswers.id, existing[0].id));
        else await db.insert(ocAnswers).values({ runId: run.id, itemId: a.itemId, ...values });
      }
      return { success: true };
    }),
    complete: protectedProcedure.input(z.object({ runId: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const rows = await db.select().from(ocRuns).where(eq(ocRuns.id, input.runId)).limit(1);
      const run = rows[0];
      if (!run) throw new TRPCError({ code: "NOT_FOUND" });
      if (!isManager(ctx.user.role) && run.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
      const required = parseItems(JSON.parse(run.snapshotJson).items).filter(item => item.required);
      const answers = await db.select().from(ocAnswers).where(eq(ocAnswers.runId, input.runId));
      const answerMap = new Map(answers.map(a => [a.itemId, a]));
      const allItems = parseItems(JSON.parse(run.snapshotJson).items);
      const missing = required.filter(item => {
        const answer = answerMap.get(item.id);
        return !answer || answer.state === "no_answer" || (!answer.value && ["short_text", "long_text", "choice", "number", "datetime", "signature"].includes(answer.answerType));
      });
      const evidenceAnswerIds = allItems.filter(item => item.evidenceOnNonconformity && answerMap.get(item.id)?.state === "nonconform").map(item => answerMap.get(item.id)!.id);
      const evidenceRows = evidenceAnswerIds.length ? await db.select({ targetId: ocEvidence.targetId }).from(ocEvidence).where(and(eq(ocEvidence.targetKind, "answer"), inArray(ocEvidence.targetId, evidenceAnswerIds))) : [];
      const missingEvidence = evidenceAnswerIds.filter(id => !evidenceRows.some(photo => photo.targetId === id));
      if (missing.length || missingEvidence.length) throw new TRPCError({ code: "PRECONDITION_FAILED", message: [missing.length ? `Preencha os ${missing.length} item(ns) obrigatório(s)` : "", missingEvidence.length ? `adicione foto aos ${missingEvidence.length} item(ns) não conforme(s)` : ""].filter(Boolean).join(" e ") + " antes de concluir." });
      await db.update(ocRuns).set({ status: "completed", completedAt: new Date() }).where(eq(ocRuns.id, input.runId));
      return { success: true };
    }),
    history: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      const rows = await db.select({ id: ocRuns.id, checklistId: ocRuns.checklistId, runType: ocRuns.runType, status: ocRuns.status, userId: ocRuns.userId, sectorId: ocRuns.sectorId, startedAt: ocRuns.startedAt, completedAt: ocRuns.completedAt, checklistTitle: ocChecklists.title, userName: ocUsers.displayName, sectorName: ocSectors.name })
        .from(ocRuns).leftJoin(ocChecklists, eq(ocRuns.checklistId, ocChecklists.id)).leftJoin(ocUsers, eq(ocRuns.userId, ocUsers.id)).leftJoin(ocSectors, eq(ocRuns.sectorId, ocSectors.id))
        .where(isManager(ctx.user.role) ? undefined : eq(ocRuns.userId, ctx.user.id)).orderBy(desc(ocRuns.startedAt)).limit(150);
      return rows;
    }),
    rateQuality: managerProcedure.input(z.object({ runId: z.number().int().positive(), rating: z.number().int().min(1).max(5), comment: z.string().max(2000).optional() })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      await db.insert(ocQualityRatings).values({ runId: input.runId, evaluatorId: ctx.user.id, rating: input.rating, comment: input.comment ?? null });
      return { success: true };
    }),
  }),
  findings: router({
    list: protectedProcedure.input(z.object({ kind: z.enum(["inspection", "nonconformity"]).optional() }).optional()).query(async ({ input, ctx }) => {
      const db = await requireDb();
      const clauses = [];
      if (!isManager(ctx.user.role)) clauses.push(eq(ocFindings.userId, ctx.user.id));
      if (input?.kind) clauses.push(eq(ocFindings.kind, input.kind));
      return db.select({ id: ocFindings.id, kind: ocFindings.kind, userId: ocFindings.userId, sectorId: ocFindings.sectorId, title: ocFindings.title, description: ocFindings.description, location: ocFindings.location, severity: ocFindings.severity, status: ocFindings.status, observation: ocFindings.observation, createdAt: ocFindings.createdAt, userName: ocUsers.displayName, sectorName: ocSectors.name })
        .from(ocFindings).leftJoin(ocUsers, eq(ocFindings.userId, ocUsers.id)).leftJoin(ocSectors, eq(ocFindings.sectorId, ocSectors.id)).where(clauses.length ? and(...clauses) : undefined).orderBy(desc(ocFindings.createdAt)).limit(200);
    }),
    create: protectedProcedure.input(z.object({ kind: z.enum(["inspection", "nonconformity"]), title: z.string().trim().min(2).max(180), description: z.string().trim().min(2).max(4000), sectorId: z.number().int().positive().nullable().optional(), location: z.string().max(180).optional(), severity: z.enum(levels).default("medium"), observation: z.string().max(4000).optional() })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const result = await db.insert(ocFindings).values({ ...input, sectorId: input.sectorId ?? null, location: input.location ?? null, observation: input.observation ?? null, userId: ctx.user.id });
      return { id: Number(result[0].insertId) };
    }),
    updateStatus: managerProcedure.input(z.object({ id: z.number().int().positive(), status: z.enum(["open", "in_progress", "resolved"]) })).mutation(async ({ input }) => {
      await (await requireDb()).update(ocFindings).set({ status: input.status, updatedAt: new Date() }).where(eq(ocFindings.id, input.id));
      return { success: true };
    }),
  }),
  tasks: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      const rows = await db.select({ id: ocTasks.id, title: ocTasks.title, description: ocTasks.description, creatorId: ocTasks.creatorId, assignedToId: ocTasks.assignedToId, sectorId: ocTasks.sectorId, dueDate: ocTasks.dueDate, priority: ocTasks.priority, status: ocTasks.status, score: ocTasks.score, completedAt: ocTasks.completedAt, createdAt: ocTasks.createdAt, assignee: ocUsers.displayName, sectorName: ocSectors.name })
        .from(ocTasks).leftJoin(ocUsers, eq(ocTasks.assignedToId, ocUsers.id)).leftJoin(ocSectors, eq(ocTasks.sectorId, ocSectors.id))
        .where(isManager(ctx.user.role) ? undefined : eq(ocTasks.assignedToId, ctx.user.id)).orderBy(desc(ocTasks.createdAt)).limit(250);
      return rows;
    }),
    create: managerProcedure.input(z.object({ title: z.string().trim().min(2).max(180), description: z.string().max(4000).optional(), assignedToId: z.number().int().positive(), sectorId: z.number().int().positive().nullable().optional(), dueDate: z.string().optional(), priority: z.enum(["low", "normal", "high", "urgent"]).default("normal") })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const result = await db.insert(ocTasks).values({ title: input.title, description: input.description ?? null, creatorId: ctx.user.id, assignedToId: input.assignedToId, sectorId: input.sectorId ?? null, dueDate: input.dueDate ? new Date(input.dueDate) : null, priority: input.priority });
      return { id: Number(result[0].insertId) };
    }),
    setStatus: protectedProcedure.input(z.object({ id: z.number().int().positive(), status: z.enum(["pending", "done", "inconclusive"]) })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const rows = await db.select().from(ocTasks).where(eq(ocTasks.id, input.id)).limit(1);
      const task = rows[0];
      if (!task) throw new TRPCError({ code: "NOT_FOUND" });
      if (!isManager(ctx.user.role) && task.assignedToId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
      const now = new Date();
      const settings = await readSettings(db);
      const withinTolerance = !task.dueDate || now.getTime() <= task.dueDate.getTime() + settings.lateToleranceDays * 86400000;
      const score = input.status === "done" ? (!task.dueDate || now <= task.dueDate ? settings.onTime : withinTolerance ? settings.late : settings.inconclusive) : input.status === "inconclusive" ? settings.inconclusive : 0;
      await db.update(ocTasks).set({ status: input.status, completedAt: input.status === "pending" ? null : now, score }).where(eq(ocTasks.id, input.id));
      return { success: true, score };
    }),
    comments: protectedProcedure.input(z.object({ taskId: z.number().int().positive() })).query(async ({ input, ctx }) => {
      const db = await requireDb();
      const task = await db.select().from(ocTasks).where(eq(ocTasks.id, input.taskId)).limit(1);
      if (!task[0] || (!isManager(ctx.user.role) && task[0].assignedToId !== ctx.user.id)) throw new TRPCError({ code: "FORBIDDEN" });
      return db.select({ id: ocTaskComments.id, content: ocTaskComments.content, createdAt: ocTaskComments.createdAt, userName: ocUsers.displayName }).from(ocTaskComments).leftJoin(ocUsers, eq(ocTaskComments.userId, ocUsers.id)).where(eq(ocTaskComments.taskId, input.taskId)).orderBy(ocTaskComments.createdAt);
    }),
    addComment: protectedProcedure.input(z.object({ taskId: z.number().int().positive(), content: z.string().trim().min(1).max(2000) })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const task = await db.select().from(ocTasks).where(eq(ocTasks.id, input.taskId)).limit(1);
      if (!task[0] || (!isManager(ctx.user.role) && task[0].assignedToId !== ctx.user.id)) throw new TRPCError({ code: "FORBIDDEN" });
      await db.insert(ocTaskComments).values({ taskId: input.taskId, userId: ctx.user.id, content: input.content });
      return { success: true };
    }),
  }),
  team: router({
    directory: managerProcedure.query(async () => {
      return (await requireDb()).select({ id: ocUsers.id, username: ocUsers.username, displayName: ocUsers.displayName, role: ocUsers.role, active: ocUsers.active }).from(ocUsers).where(eq(ocUsers.active, true)).orderBy(ocUsers.displayName);
    }),
    list: adminProcedure.query(async () => {
      const rows = await (await requireDb()).select({ id: ocUsers.id, username: ocUsers.username, displayName: ocUsers.displayName, role: ocUsers.role, active: ocUsers.active, createdAt: ocUsers.createdAt, lastSignedIn: ocUsers.lastSignedIn }).from(ocUsers).orderBy(ocUsers.displayName);
      return rows;
    }),
    create: adminProcedure.input(z.object({ username: z.string().trim().regex(/^[a-zA-Z0-9._-]{3,48}$/), displayName: z.string().trim().min(2).max(120), password: z.string().min(12).max(128), role: z.enum(roles) })).mutation(async ({ input }) => {
      const db = await requireDb();
      try { await db.insert(ocUsers).values({ username: input.username.toLowerCase(), displayName: input.displayName, passwordHash: await passwordHash(input.password), role: input.role }); }
      catch { throw new TRPCError({ code: "CONFLICT", message: "Nome de usuário já cadastrado." }); }
      return { success: true };
    }),
    update: adminProcedure.input(z.object({ id: z.number().int().positive(), displayName: z.string().trim().min(2).max(120), role: z.enum(roles), active: z.boolean(), newPassword: z.string().min(12).max(128).optional() })).mutation(async ({ input, ctx }) => {
      if (input.id === ctx.user.id && (!input.active || input.role !== "administrator")) throw new TRPCError({ code: "BAD_REQUEST", message: "Não é permitido remover seu próprio acesso administrativo." });
      const db = await requireDb();
      const update: Partial<typeof ocUsers.$inferInsert> = { displayName: input.displayName, role: input.role, active: input.active, updatedAt: new Date() };
      if (input.newPassword) update.passwordHash = await passwordHash(input.newPassword);
      await db.update(ocUsers).set(update).where(eq(ocUsers.id, input.id));
      if (!input.active || input.newPassword) await destroyUserSessions(input.id);
      return { success: true };
    }),
  }),
  settings: router({
    get: adminProcedure.query(async () => readSettings(await requireDb())),
    update: adminProcedure.input(z.object({ onTime: z.number().int().min(0).max(1000), late: z.number().int().min(0).max(1000), inconclusive: z.number().int().min(0).max(1000), lateToleranceDays: z.number().int().min(0).max(30) })).mutation(async ({ input }) => {
      const db = await requireDb();
      for (const [key, value] of Object.entries(input)) await db.insert(ocSettings).values({ key, value: String(value) }).onDuplicateKeyUpdate({ set: { value: String(value), updatedAt: new Date() } });
      return { success: true };
    }),
  }),
  evidence: router({
    list: protectedProcedure.input(z.object({ targetKind: z.enum(["finding", "answer"]), targetId: z.number().int().positive() })).query(async ({ input, ctx }) => {
      const db = await requireDb();
      if (!(await canViewTarget(db, ctx.user, input.targetKind, input.targetId))) throw new TRPCError({ code: "FORBIDDEN" });
      const rows = await db.select({ id: ocEvidence.id, fileName: ocEvidence.fileName, mimeType: ocEvidence.mimeType, caption: ocEvidence.caption, markJson: ocEvidence.markJson, createdAt: ocEvidence.createdAt }).from(ocEvidence).where(and(eq(ocEvidence.targetKind, input.targetKind), eq(ocEvidence.targetId, input.targetId))).orderBy(ocEvidence.createdAt);
      return rows.map(e => ({ ...e, url: `/api/evidence/${e.id}`, mark: e.markJson ? JSON.parse(e.markJson) : null, markJson: undefined }));
    }),
    upload: protectedProcedure.input(z.object({ targetKind: z.enum(["finding", "answer"]), targetId: z.number().int().positive(), fileName: z.string().max(180), mimeType: z.enum(["image/jpeg", "image/png"]), dataBase64: z.string().min(16).max(9000000), caption: z.string().max(500).optional(), mark: z.object({ type: z.enum(["circle", "arrow"]).optional(), x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).optional() })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      if (!(await canViewTarget(db, ctx.user, input.targetKind, input.targetId))) throw new TRPCError({ code: "FORBIDDEN" });
      const bytes = Buffer.from(input.dataBase64, "base64");
      if (!bytes.length || bytes.length > 6 * 1024 * 1024) throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "A foto deve ter até 6 MB." });
      const isPng = bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
      if ((input.mimeType === "image/png" && !isPng) || (input.mimeType === "image/jpeg" && !isJpeg)) throw new TRPCError({ code: "BAD_REQUEST", message: "O conteúdo do arquivo não corresponde ao formato de imagem informado." });
      const extension = input.mimeType === "image/png" ? "png" : "jpg";
      const path = `orbitcheck/${input.targetKind}/${input.targetId}/${randomUUID()}.${extension}`;
      const stored = await storagePut(path, bytes, input.mimeType);
      const inserted = await db.insert(ocEvidence).values({ ownerId: ctx.user.id, targetKind: input.targetKind, targetId: input.targetId, storageKey: stored.key, fileName: input.fileName.slice(0, 180), mimeType: input.mimeType, caption: input.caption ?? null, markJson: input.mark ? JSON.stringify(input.mark) : null });
      return { id: Number(inserted[0].insertId), url: `/api/evidence/${Number(inserted[0].insertId)}` };
    }),
  }),
  reports: router({
    list: protectedProcedure.input(reportFilter).query(async ({ input, ctx }) => getReportData(ctx.user, input)),
    photos: protectedProcedure.input(photoReportFilter).query(async ({ input, ctx }) => getPhotoData(ctx.user, input)),
    exportWord: protectedProcedure.input(photoReportFilter.extend({ format: z.enum(["photos", "complete", "detailed"]) })).mutation(async ({ input, ctx }) => {
      const photosOnly = input.format === "photos";
      const photos = photosOnly ? await getPhotoData(ctx.user, input) : [];
      const report = photosOnly ? [] : await getReportData(ctx.user, input);
      if (photosOnly ? !photos.length : !report.length) throw new TRPCError({ code: "NOT_FOUND", message: photosOnly ? "Nenhuma foto encontrada para o período e filtros escolhidos." : "Nenhuma execução encontrada para os filtros escolhidos." });
      const children: Array<Paragraph> = [new Paragraph({ text: `OrbitCheck · ${input.format === "photos" ? "Fotos e observações" : input.format === "detailed" ? "Relatório detalhado" : "Relatório completo"}`, heading: HeadingLevel.TITLE }), new Paragraph({ text: `Gerado em ${new Date().toLocaleString("pt-BR")}` })];
      const labelState: Record<string, string> = { conform: "Conforme", nonconform: "Não conforme", not_applicable: "Não se aplica", no_answer: "Sem resposta" };
      if (photosOnly) {
        children.push(new Paragraph({ text: `Período das fotos: ${input.from ?? "sem início"} — ${input.to ?? "sem fim"}` }));
        for (const photo of photos) {
          const recordType = photo.recordType === "checklist" ? "Checklist" : photo.recordType === "inspection" ? "Inspeção" : "Inconformidade";
          children.push(new Paragraph({ text: photo.caption || photo.fileName, heading: HeadingLevel.HEADING_1 }));
          children.push(new Paragraph({ text: `${recordType} · ${photo.recordTitle ?? "Registro"}${photo.itemLabel ? ` · ${photo.itemLabel}` : ""} · ${photo.ownerName} · ${photo.sectorName ?? "Sem setor"} · ${photo.createdAt.toLocaleString("pt-BR")}` }));
          if (photo.observation) children.push(new Paragraph({ text: `Observação: ${photo.observation}` }));
          try {
            const ev = await dbEvidenceBytes(photo.id, ctx.user);
            if (ev) children.push(new Paragraph({ children: [new ImageRun({ data: ev, transformation: { width: 480, height: 300 }, type: answerMimeFor(ev) })] }));
          } catch { children.push(new Paragraph({ text: `Evidência indisponível: ${photo.fileName}` })); }
        }
      }
      for (const run of report) {
        children.push(new Paragraph({ text: run.checklistTitle ?? "Checklist", heading: HeadingLevel.HEADING_1 }));
        if (input.format === "detailed") {
          children.push(new Paragraph({ children: [new TextRun({ text: `Responsável: ${run.userName ?? "—"}   ·   Setor: ${run.sectorName ?? "—"}   ·   Data: ${run.startedAt.toLocaleString("pt-BR")}   ·   Tipo: ${run.runType}` })] }));
        }
        for (const answer of run.answers) {
          const photos = answer.photos;
          if (input.format === "photos") {
            if (!photos.length && !answer.observation) continue;
            children.push(new Paragraph({ text: answer.label, heading: HeadingLevel.HEADING_2 }));
            if (answer.observation) children.push(new Paragraph({ text: `Observação: ${answer.observation}` }));
            for (const photo of photos) {
              if (photo.caption) children.push(new Paragraph({ text: `Legenda: ${photo.caption}` }));
              try {
                const ev = await dbEvidenceBytes(photo.id, ctx.user);
                if (ev) children.push(new Paragraph({ children: [new ImageRun({ data: ev, transformation: { width: 480, height: 300 }, type: answerMimeFor(ev) })] }));
              } catch { children.push(new Paragraph({ text: `Evidência indisponível: ${photo.fileName}` })); }
            }
          } else {
            children.push(new Paragraph({ text: `${answer.label} — ${labelState[answer.state] ?? answer.state}`, heading: HeadingLevel.HEADING_2 }));
            if (answer.value) children.push(new Paragraph({ text: `Resposta: ${answer.value}` }));
            if (answer.observation) children.push(new Paragraph({ text: `Observação: ${answer.observation}` }));
            for (const photo of photos) {
              if (photo.caption) children.push(new Paragraph({ text: `Foto: ${photo.caption}` }));
              try {
                const ev = await dbEvidenceBytes(photo.id, ctx.user);
                if (ev) children.push(new Paragraph({ children: [new ImageRun({ data: ev, transformation: { width: 480, height: 300 }, type: answerMimeFor(ev) })] }));
              } catch { children.push(new Paragraph({ text: `Evidência indisponível: ${photo.fileName}` })); }
            }
          }
        }
      }
      const buffer = await Packer.toBuffer(new Document({ sections: [{ children }] }));
      return { fileName: `orbitcheck-relatorio-${new Date().toISOString().slice(0, 10)}.docx`, dataBase64: buffer.toString("base64") };
    }),
  }),
});

async function dbEvidenceBytes(evidenceId: number, user: { id: number; role: string }) {
  const db = await requireDb();
  const rows = await db.select().from(ocEvidence).where(eq(ocEvidence.id, evidenceId)).limit(1);
  const item = rows[0];
  if (!item || !(await canViewTarget(db, user, item.targetKind, item.targetId))) return null;
  const signed = await storageGetSignedUrl(item.storageKey);
  const response = await fetch(signed);
  if (!response.ok) throw new Error("Falha ao carregar evidência");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 8 * 1024 * 1024) throw new Error("Evidência excede limite de exportação");
  return bytes;
}
function answerMimeFor(bytes: Buffer): "png" | "jpg" {
  return bytes[0] === 0x89 && bytes[1] === 0x50 ? "png" : "jpg";
}
