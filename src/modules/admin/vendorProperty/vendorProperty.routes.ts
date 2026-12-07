import { Router } from "express";
import { VendorPropertyController } from "../../vendorProperty/property.controller.js";
import { propertyTransferController } from "../../vendorProperty/propertyTransfer.controller.js";
import { protect } from "../../../shared/middlewares/verifyToken.js";
import { authorize } from "../../../shared/middlewares/roleMiddleware.js";

const router = Router();
const controller = new VendorPropertyController();

// ─── Admin Routes for Additional Property Management ───────

// Get all pending additional properties
router.get(
  "/pending",
  protect,
  authorize("admin"),
  controller.getPendingAdditionalProperties,
);

// Approve an additional property
router.post(
  "/:id/approve",
  protect,
  authorize("admin"),
  controller.approveAdditionalProperty,
);

// Reject an additional property
router.post(
  "/:id/reject",
  protect,
  authorize("admin"),
  controller.rejectAdditionalProperty,
);

// ─── Admin Routes for Property Transfer Management ─────────

// Get all property transfer requests
router.get(
  "/transfers",
  protect,
  authorize("admin"),
  propertyTransferController.getAdminTransferRequests,
);

// Approve a property transfer request
router.patch(
  "/transfers/:id/approve",
  protect,
  authorize("admin"),
  propertyTransferController.approveTransferRequest,
);

// Reject a property transfer request
router.patch(
  "/transfers/:id/reject",
  protect,
  authorize("admin"),
  propertyTransferController.rejectTransferRequest,
);

export default router;
