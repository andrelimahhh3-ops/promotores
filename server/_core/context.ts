import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { OrbitUser } from "../../drizzle/schema";
import { resolveOrbitUser } from "../auth";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: OrbitUser | null;
};

export async function createContext(opts: CreateExpressContextOptions): Promise<TrpcContext> {
  let user: OrbitUser | null = null;
  try {
    user = await resolveOrbitUser(opts.req);
  } catch {
    // Unauthenticated calls are expected for setup and login procedures.
    user = null;
  }
  return { req: opts.req, res: opts.res, user };
}
