import { Router } from "express";
import type { Db } from "../db/types.js";
import type { AuthOptions } from "../helper/sessionCookie.js";
import { createAuthController } from "../controllers/auth.controller.js";

export function createAuthRouter(db: Db, options: AuthOptions) {
  const router = Router();
  const auth = createAuthController(db, options);

  router.post("/guest-login", auth.guestLogin);
  router.post("/register", auth.register);
  router.post("/login", auth.login);
  router.get("/me", auth.getMe);
  router.delete("/me", auth.signOut);

  return router;
}
