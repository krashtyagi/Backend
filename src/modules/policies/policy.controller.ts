import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import Vendor from "../vendors/vendor.model.js";
import Hotel from "../hotels/hotel.model.js";
import policyService from "./policy.service.js";
import logger from "../../shared/utils/logger.js";

const ALLOWED_POLICY_FIELDS = [
  "checkInTime",
  "checkInNote",
  "checkOutTime",
  "checkOutNote",
  "cancellationPolicy",
  "prepaymentRequired",
  "childrenAllowed",
  "childrenPolicy",
  "extraBedPolicy",
  "ageRestriction",
  "smokingAllowed",
  "smokingPolicy",
  "petsAllowed",
  "petPolicy",
  "quietHours",
] as const;

function pickPolicyFields(body: Record<string, any>) {
  const payload: Record<string, any> = {};
  for (const field of ALLOWED_POLICY_FIELDS) {
    if (body[field] !== undefined) {
      payload[field] =
        typeof body[field] === "string" ? body[field].trim() : body[field];
    }
  }
  return payload;
}

export class PolicyController {
  //Vendor: set policy
  public async setPolicy(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const vendor = await Vendor.findOne({ userId: (req as any).user._id });
      if (!vendor) throw new Error("Vendor profile not found");

      const hotel = await Hotel.findOne({
        _id: req.body.hotelId,
        vendorId: vendor._id,
      });

      if (!hotel) throw new Error("Unauthorized hotel access");

      const policy = await policyService.upsertPolicy(
        req.body.hotelId,
        pickPolicyFields(req.body || {}),
      );

      res.status(200).json({
        success: true,
        message: "Hotel policy updated",
        data: policy,
      });
    } catch (error) {
      logger.error("Controller Error: setPolicy", error);
      next(error);
    }
  }

  // Admin: get policy for any hotel
  public async adminGetPolicy(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const hotelId = String(req.params.hotelId || "");
      if (!mongoose.isValidObjectId(hotelId)) {
        res.status(400).json({ success: false, message: "Invalid hotel ID" });
        return;
      }
      const policy = await policyService.getPolicyByHotel(hotelId);
      res.status(200).json({ success: true, data: policy });
    } catch (error) {
      logger.error("Controller Error: adminGetPolicy", error);
      next(error);
    }
  }

  // Admin: create or update policy for any hotel
  public async adminUpsertPolicy(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const hotelId = String(req.params.hotelId || "");
      if (!mongoose.isValidObjectId(hotelId)) {
        res.status(400).json({ success: false, message: "Invalid hotel ID" });
        return;
      }
      const hotel = await Hotel.findById(hotelId).select("_id").lean();
      if (!hotel) {
        res.status(404).json({ success: false, message: "Hotel not found" });
        return;
      }
      const payload = pickPolicyFields(req.body || {});
      const policy = await policyService.upsertPolicy(hotelId, payload);
      res.status(200).json({
        success: true,
        message: "Hotel policies & house rules updated",
        data: policy,
      });
    } catch (error) {
      logger.error("Controller Error: adminUpsertPolicy", error);
      next(error);
    }
  }

  // Public: get global default hotel policy
  public async getDefaultPolicy(
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const policy = await policyService.getGlobalDefaultPolicy();
      res.status(200).json({ success: true, data: policy });
    } catch (error) {
      logger.error("Controller Error: getDefaultPolicy", error);
      next(error);
    }
  }

  // Admin: update global default hotel policy from Admin Settings
  public async adminUpsertDefaultPolicy(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload = pickPolicyFields(req.body || {});
      const policy = await policyService.upsertGlobalDefaultPolicy(payload);
      res.status(200).json({
        success: true,
        message: "Global hotel policies & house rules updated",
        data: policy,
      });
    } catch (error) {
      logger.error("Controller Error: adminUpsertDefaultPolicy", error);
      next(error);
    }
  }

  //User: get policy
  public async getPolicy(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const policy = await policyService.getPolicyByHotel(req.params.hotelId);

      res.status(200).json({
        success: true,
        data: policy,
      });
    } catch (error) {
      logger.error("Controller Error: getPolicy", error);
      next(error);
    }
  }
}
