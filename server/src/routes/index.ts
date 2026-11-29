import { Router } from "express";
import type { Db } from "../db/types.js";
import type { AuthOptions } from "../helper/sessionCookie.js";
import { createAuthRouter } from "./auth.routes.js";

/** Every route under /api. */
export function createApiRouter(db: Db, options: AuthOptions) {
  const router = Router();

  router.get("/hello", (_req, res) => {
    res.json({ status: "ok" });
  });

  router.use("/auth", createAuthRouter(db, options));

  return router;
}
