import { Router } from "express";
import type { Db } from "../db/types.js";
import type { AuthOptions } from "../helper/sessionCookie.js";
import { createAccountController } from "../controllers/account.controller.js";
import { createRequireAuth } from "../middlewares/requireAuth.js";

/** Settings for the signed-in Host. Every route needs a valid Session. */
export function createAccountRouter(db: Db, options: AuthOptions) {
  const router = Router();
  const account = createAccountController(db, options);

  router.use(createRequireAuth(db, options));
  router.delete("/", account.deleteAccount);
  router.patch("/profile", account.updateProfile);
  router.put("/avatar", account.updateAvatar);
  router.delete("/avatar", account.removeAvatar);
  router.patch("/email", account.updateEmail);
  router.patch("/password", account.updatePassword);
  router.get("/sessions", account.listSessions);
  router.delete("/sessions", account.revokeOthers);
  router.delete("/sessions/:id", account.revokeSession);

  return router;
}
