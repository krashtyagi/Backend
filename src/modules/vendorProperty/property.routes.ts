import { Router } from "express";
import { VendorPropertyController } from "./property.controller.js";
import { propertyTransferController } from "./propertyTransfer.controller.js";
import { protect } from "../../shared/middlewares/verifyToken.js";
import { authorize } from "../../shared/middlewares/roleMiddleware.js";

const router = Router();
const controller = new VendorPropertyController();

// ─── Vendor Routes ─────────────────────────────────────────

// List all properties for the authenticated vendor
router.get(
  "/",
  protect,
  authorize("vendor"),
  controller.getVendorProperties,
);

// Get currently active property details
router.get(
  "/active",
  protect,
  authorize("vendor"),
  controller.getActiveProperty,
);

// Add a new property (hotel/tour) to existing vendor
router.post(
  "/add",
  protect,
  authorize("vendor"),
  controller.addVendorProperty,
);

// Switch the active property
router.post(
  "/switch",
  protect,
  authorize("vendor"),
  controller.switchActiveProperty,
);

// ─── Property Transfer Routes (Vendor) ───────────────────────

// Request property transfer to another vendor
router.post(
  "/transfer",
  protect,
  authorize("vendor"),
  propertyTransferController.createTransferRequest,
);

// Get my outgoing and incoming transfer requests
router.get(
  "/transfers",
  protect,
  authorize("vendor"),
  propertyTransferController.getVendorTransferRequests,
);

// Cancel my pending transfer request
router.delete(
  "/transfers/:id",
  protect,
  authorize("vendor"),
  propertyTransferController.cancelTransferRequest,
);

export default router;
