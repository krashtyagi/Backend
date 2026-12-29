import { Router } from "express";
import { PolicyController } from "./policy.controller.js";
import { protect } from "../../shared/middlewares/verifyToken.js";
import { authorize } from "../../shared/middlewares/roleMiddleware.js";

const router = Router();
const controller = new PolicyController();

// Public
router.get("/defaults", controller.getDefaultPolicy);
router.get("/hotel/:hotelId", controller.getPolicy);

// Vendor
router.use(protect);
router.post("/", authorize("vendor"), controller.setPolicy);

// Admin
router.get("/admin/defaults", authorize("admin"), controller.getDefaultPolicy);
router.put("/admin/defaults", authorize("admin"), controller.adminUpsertDefaultPolicy);
router.get("/admin/hotel/:hotelId", authorize("admin"), controller.adminGetPolicy);
router.put("/admin/hotel/:hotelId", authorize("admin"), controller.adminUpsertPolicy);

export default router;
