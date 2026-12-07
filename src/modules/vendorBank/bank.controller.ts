import { Request, Response, NextFunction } from "express";
import Vendor from "../vendors/vendor.model.js";
import bankService from "./bank.service.js";
import logger from "../../shared/utils/logger.js";

export class BankController {
  // Get vendor bank details
  public async getBankDetails(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = (req as any).user._id;
      const vendor = await Vendor.findOne({ userId });

      if (!vendor) {
        res.status(404).json({
          success: false,
          message: "Vendor profile not found",
        });
        return;
      }

      const bank = await bankService.getBankDetails(vendor._id);

      res.status(200).json({
        success: true,
        data: bank || null,
        bankStatus: bank ? bank.verificationStatus : "not_added",
      });
    } catch (error) {
      logger.error("Controller Error: getBankDetails", error);
      next(error);
    }
  }

  // Create or update vendor bank details
  public async createBankDetails(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = (req as any).user._id;
      const vendor = await Vendor.findOne({ userId });

      if (!vendor) {
        res.status(404).json({
          success: false,
          message: "Vendor profile not found",
        });
        return;
      }

      const bank = await bankService.createBankDetails(vendor, req.body);

      res.status(200).json({
        success: true,
        message: "Bank details saved successfully",
        data: {
          currentStep: vendor.currentStep,
          registrationStep: vendor.registrationStep,
          status: vendor.status,
          bank,
        },
      });
    } catch (error) {
      logger.error("Controller Error: createBankDetails", error);
      next(error);
    }
  }
}

export default BankController;
