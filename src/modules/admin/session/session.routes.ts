import { Router } from "express";
import { SessionController } from "./session.controller.js";
import { protect } from "../../../shared/middlewares/verifyToken.js";
import { authorize } from "../../../shared/middlewares/roleMiddleware.js";

const router = Router();
const sessionController = new SessionController();

// GET all active sessions (paginated, filterable)
router.get(
  "/",
  protect,
  authorize("admin", "super_admin"),
  sessionController.getAllSessions
);

// GET my active sessions (current admin)
router.get(
  "/my-sessions",
  protect,
  authorize("admin", "super_admin"),
  sessionController.getMySessions
);

// DELETE / revoke other sessions for current admin
router.delete(
  "/revoke-other-sessions",
  protect,
  authorize("admin", "super_admin"),
  sessionController.revokeOtherSessions
);

// GET active sessions for a specific user
router.get(
  "/user/:userId",
  protect,
  authorize("admin", "super_admin"),
  sessionController.getUserSessions
);

// DELETE / revoke a single session
router.delete(
  "/:sessionId",
  protect,
  authorize("admin", "super_admin"),
  sessionController.revokeSession
);

// DELETE / revoke all sessions for a user
router.delete(
  "/user/:userId",
  protect,
  authorize("admin", "super_admin"),
  sessionController.revokeAllUserSessions
);

export default router;
