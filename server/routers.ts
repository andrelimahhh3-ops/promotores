import { systemRouter } from "./_core/systemRouter";
import { router } from "./_core/trpc";
import { orbitcheckRouter } from "./orbitcheckRouter";

export const appRouter = router({
  system: systemRouter,
  orbitcheck: orbitcheckRouter,
});

export type AppRouter = typeof appRouter;
