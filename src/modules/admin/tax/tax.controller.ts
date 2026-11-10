import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import taxService from "./tax.service.js";
import User from "../../auth/auth.model.js";

async function verifyAdminPassword(userId: any, candidatePassword: string): Promise<boolean> {
  if (!candidatePassword) return false;
  const user = await User.findById(userId).select("+password");
  if (!user) return false;

  let isMatch = false;
  if (user.password) {
    isMatch = await user.comparePassword(candidatePassword);
  }

  if (!isMatch) {
    const db = mongoose.connection.db;
    if (db) {
      const account = await db.collection("account").findOne({
        $or: [
          { userId: user._id, providerId: "credential" },
          { userId: user._id.toString(), providerId: "credential" },
        ],
      });
      if (account?.password) {
        const bcrypt = (await import("bcryptjs")).default;
        isMatch = await bcrypt.compare(candidatePassword, account.password);
      }
    }
  }

  return isMatch;
}

export class TaxController {
  /**
   * Verify admin password to reveal/unlock tax rate settings
   */
  public async verifyTaxPassword(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<any> {
    try {
      const userId = (req as any).user?._id || (req as any).user?.id;
      const { password } = req.body;

      if (!password) {
        return res.status(400).json({
          success: false,
          message: "Admin password is required to reveal tax settings",
        });
      }

      const isValid = await verifyAdminPassword(userId, password);
      if (!isValid) {
        return res.status(401).json({
          success: false,
          message: "Incorrect admin password. Access denied.",
        });
      }

      const tax = await taxService.getActiveTax();

      return res.status(200).json({
        success: true,
        message: "Admin password verified successfully",
        data: tax,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Set tax percentage - requires password confirmation
   */
  public async setTax(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<any> {
    try {
      const userId = (req as any).user?._id || (req as any).user?.id;
      const { taxPercentage, password } = req.body;

      if (!password) {
        return res.status(401).json({
          success: false,
          message: "Admin password is required to modify tax rates",
        });
      }

      const isValid = await verifyAdminPassword(userId, password);
      if (!isValid) {
        return res.status(401).json({
          success: false,
          message: "Incorrect admin password. Tax changes rejected.",
        });
      }

      const tax = await taxService.setTax(userId, taxPercentage);

      return res.status(200).json({
        success: true,
        message: "Tax percentage updated successfully",
        data: tax,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get active tax status. Returns locked status if unauthenticated/unlocked.
   */
  public async getActiveTax(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<any> {
    try {
      // If an admin password is provided via header or body or query, verify and return
      const password = req.headers["x-admin-password"] as string || req.query.password as string;
      const userId = (req as any).user?._id || (req as any).user?.id;

      if (password && userId) {
        const isValid = await verifyAdminPassword(userId, password);
        if (isValid) {
          const tax = await taxService.getActiveTax();
          return res.status(200).json({
            success: true,
            isLocked: false,
            data: tax,
          });
        }
      }

      // Check if user is an authorized admin without password unlock - tax is masked
      return res.status(200).json({
        success: true,
        isLocked: true,
        message: "Admin password verification required to inspect tax rate",
        data: {
          isLocked: true,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

