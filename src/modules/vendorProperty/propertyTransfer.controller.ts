import { Request, Response, NextFunction } from "express";
import * as transferService from "./propertyTransfer.service.js";
import logger from "../../shared/utils/logger.js";

export class PropertyTransferController {
  // Vendor: create transfer request
  public async createTransferRequest(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = (req as any).user._id;
      const { propertyId, receiverEmail, reason } = req.body;

      if (!propertyId || !receiverEmail) {
        res.status(400).json({
          success: false,
          message: "propertyId and receiverEmail are required",
        });
        return;
      }

      const result = await transferService.createTransferRequest(
        userId,
        propertyId,
        receiverEmail,
        reason
      );

      res.status(201).json({
        success: true,
        message: "Property transfer request submitted for admin verification",
        data: result,
      });
    } catch (error: any) {
      logger.error("Controller Error: createTransferRequest", error);
      res.status(400).json({
        success: false,
        message: error.message || "Failed to create transfer request",
      });
    }
  }

  // Vendor: get my transfer requests
  public async getVendorTransferRequests(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = (req as any).user._id;
      const result = await transferService.getVendorTransferRequests(userId);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      logger.error("Controller Error: getVendorTransferRequests", error);
      next(error);
    }
  }

  // Vendor: cancel my pending transfer request
  public async cancelTransferRequest(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = (req as any).user._id;
      const { id } = req.params;

      const result = await transferService.cancelTransferRequest(userId, String(id));

      res.status(200).json({
        success: true,
        message: result.message,
      });
    } catch (error: any) {
      logger.error("Controller Error: cancelTransferRequest", error);
      res.status(400).json({
        success: false,
        message: error.message || "Failed to cancel transfer request",
      });
    }
  }

  // Admin: list all transfer requests
  public async getAdminTransferRequests(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const result = await transferService.getAdminTransferRequests(req.query);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      logger.error("Controller Error: getAdminTransferRequests", error);
      next(error);
    }
  }

  // Admin: approve transfer request
  public async approveTransferRequest(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const adminId = (req as any).user._id;
      const { id } = req.params;
      const { remark } = req.body;

      const result = await transferService.approveTransferRequest(
        String(id),
        adminId,
        remark
      );

      res.status(200).json({
        success: true,
        message: result.message,
        data: result.data,
      });
    } catch (error: any) {
      logger.error("Controller Error: approveTransferRequest", error);
      res.status(400).json({
        success: false,
        message: error.message || "Failed to approve transfer request",
      });
    }
  }

  // Admin: reject transfer request
  public async rejectTransferRequest(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const adminId = (req as any).user._id;
      const { id } = req.params;
      const { remark } = req.body;

      const result = await transferService.rejectTransferRequest(
        String(id),
        adminId,
        remark
      );

      res.status(200).json({
        success: true,
        message: result.message,
        data: result.data,
      });
    } catch (error: any) {
      logger.error("Controller Error: rejectTransferRequest", error);
      res.status(400).json({
        success: false,
        message: error.message || "Failed to reject transfer request",
      });
    }
  }
}

export const propertyTransferController = new PropertyTransferController();
export default propertyTransferController;
