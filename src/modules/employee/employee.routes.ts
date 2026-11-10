import { Router } from "express";
import {
  applyJob,
  listJobApplications,
  updateJobApplicationStatus,
  loginEmployee,
  getEmployeeMe,
  listEmployees,
} from "./employee.controller.js";
import { protect } from "../../shared/middlewares/verifyToken.js";
import { authorize } from "../../shared/middlewares/roleMiddleware.js";

const router = Router();

// ── Public Routes ──
router.post("/jobs/apply", applyJob);
router.post("/login", loginEmployee);

// ── Authenticated Employee Routes ──
router.get("/me", protect, getEmployeeMe);

// ── Admin-Only Employee & Application Management Routes ──
router.get("/jobs/applications", protect, authorize("admin", "super_admin"), listJobApplications);
router.patch("/jobs/applications/:id", protect, authorize("admin", "super_admin"), updateJobApplicationStatus);
router.get("/list", protect, authorize("admin", "super_admin"), listEmployees);

export default router;

