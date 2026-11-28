import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";

const t = initTRPC.context<TrpcContext>().create({ transformer: superjson });
export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async ({ ctx, next }) => {
  if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Faça login para continuar." });
  return next({ ctx: { ...ctx, user: ctx.user } });
});
export const protectedProcedure = t.procedure.use(requireUser);

export const adminProcedure = t.procedure.use(t.middleware(async ({ ctx, next }) => {
  if (!ctx.user || ctx.user.role !== "administrator") throw new TRPCError({ code: "FORBIDDEN", message: "Apenas administradores podem realizar esta ação." });
  return next({ ctx: { ...ctx, user: ctx.user } });
}));

export const managerProcedure = t.procedure.use(t.middleware(async ({ ctx, next }) => {
  if (!ctx.user || !["administrator", "supervisor"].includes(ctx.user.role)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Ação disponível para supervisores e administradores." });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
}));
