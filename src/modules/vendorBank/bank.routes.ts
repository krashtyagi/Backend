import { Router } from "express";
import { BankController } from "./bank.controller.js";
import { protect } from "../../shared/middlewares/verifyToken.js";
import { authorize } from "../../shared/middlewares/roleMiddleware.js";

const router = Router();
const bankController = new BankController();

// Get vendor bank details
router.get(
  "/",
  protect,
  authorize("vendor"),
  bankController.getBankDetails
);

// Create vendor bank details
router.post(
  "/",
  protect,
  authorize("vendor"),
  bankController.createBankDetails
);

// Update vendor bank details (e.g. from settings)
router.put(
  "/",
  protect,
  authorize("vendor"),
  bankController.createBankDetails
);

export default router;
