import { Request, Response, NextFunction } from "express";
import { fromNodeHeaders } from "better-auth/node";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { auth } from "../config/betterAuth.js";
import User from "../../modules/auth/auth.model.js";
import Vendor from "../../modules/vendors/vendor.model.js";
import logger from "../utils/logger.js";

export const ADMIN_ROLES = [
  "admin",
  "super_admin",
  "blog_author",
  "blog_editor",
  "seo_manager",
  "reviewer",
];

export function isRoleAllowedForOrigin(userOrRole: any = "user", origin: string = ""): boolean {
  if (!origin) return true;
  const lower = origin.toLowerCase();
  const role = typeof userOrRole === "string" ? userOrRole : userOrRole?.role || "user";
  const isVendor = typeof userOrRole === "object" ? Boolean(userOrRole?.isVendor || userOrRole?.vendorId) : false;

  // Admin portal (:3002, admin.trivllo.com, *-admin.vercel.app, admin-*.vercel.app)
  if (
    lower.includes("3002") ||
    lower.includes("admin.") ||
    lower.includes("-admin.") ||
    lower.includes("admin-") ||
    lower.includes("-admin-")
  ) {
    return ADMIN_ROLES.includes(role);
  }

  // Vendor portal (:3001, partner.trivllo.com, vendor.trivllo.com, *-vendor*, *-partner*)
  if (
    lower.includes("3001") ||
    lower.includes("vendor.") ||
    lower.includes("partner.") ||
    lower.includes("-vendor") ||
    lower.includes("vendor-") ||
    lower.includes("-partner") ||
    lower.includes("partner-")
  ) {
    return role === "vendor" || isVendor;
  }

  // Customer frontend (:3000 or customer facing domain)
  // Regular users, blog editors, SEO managers, reviewers, and admins can browse & book on customer frontend
  if (
    lower.includes("3000") ||
    (lower.includes("trivllo.com") &&
      !lower.includes("admin.") &&
      !lower.includes("vendor.") &&
      !lower.includes("partner."))
  ) {
    return role !== "vendor" && !isVendor;
  }
  return true;
}

async function resolveUserFromBearerToken(token: string): Promise<any | null> {
  if (!token || token === "better-auth-session") return null;

  try {
    // 1. Try finding in Better Auth database session collection (support both 'session' and 'sessions')
    const db = mongoose.connection.db;
    if (db) {
      let sessionDoc = await db.collection("session").findOne({
        token,
        expiresAt: { $gt: new Date() },
      });

      if (!sessionDoc) {
        sessionDoc = await db.collection("sessions").findOne({
          token,
          expiresAt: { $gt: new Date() },
        });
      }

      if (sessionDoc?.userId) {
        let user = await User.findById(sessionDoc.userId);
        if (!user && mongoose.isValidObjectId(sessionDoc.userId)) {
          user = await User.findById(new mongoose.Types.ObjectId(sessionDoc.userId));
        }
        if (user) return user;
      }
    }
  } catch (err: any) {
    logger.debug(`Bearer session lookup failed: ${err?.message}`);
  }

  try {
    // 2. Try legacy JWT verification
    const decoded: any = jwt.verify(
      token,
      (process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || "default_secret") as string
    );
    if (decoded?.id) {
      const user = await User.findById(decoded.id);
      if (user) return user;
    }
  } catch (jwtErr: any) {
    // Not a valid JWT, ignore
  }

  return null;
}

export const betterAuthProtect = async (req: any, res: any, next: NextFunction) => {
  try {
    const origin = (req.headers.origin || req.headers.referer || "").toLowerCase();

    // 1. Prioritize explicit Authorization: Bearer <token> from portal's own localStorage
    let bearerToken: string | undefined;
    if (req.headers.authorization?.startsWith("Bearer ")) {
      bearerToken = req.headers.authorization.split(" ")[1]?.trim();
    }

    if (bearerToken && bearerToken !== "better-auth-session") {
      const bearerUser = await resolveUserFromBearerToken(bearerToken);
      if (bearerUser) {
        // Auto-detect vendor status if user has a Vendor record in MongoDB
        if (!bearerUser.isVendor && bearerUser.role !== "vendor") {
          const vendor = await Vendor.findOne({ userId: bearerUser._id }).select("_id");
          if (vendor) {
            bearerUser.isVendor = true;
            bearerUser.role = "vendor";
          }
        }

        if (!isRoleAllowedForOrigin(bearerUser, origin)) {
          return res.status(403).json({
            success: false,
            message: "Access denied. Insufficient portal permissions.",
          });
        }

        req.user = bearerUser;
        req.vendorId = null;
        if (bearerUser.role === "vendor" || bearerUser.isVendor) {
          const vendor = await Vendor.findOne({ userId: bearerUser._id }).select("_id");
          if (vendor) req.vendorId = vendor._id;
        }

        return next();
      }
    }

    // 2. Fall back to Better Auth Session (cookies or session headers)
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (session && session.user) {
      // Auto-detect vendor status for session user if they have a Vendor record
      let isVendorUser = (session.user as any).role === "vendor" || (session.user as any).isVendor;
      if (!isVendorUser && session.user.id) {
        const v = await Vendor.findOne({ userId: session.user.id }).select("_id");
        if (v) isVendorUser = true;
      }

      const userToCheck = isVendorUser
        ? { ...session.user, role: "vendor", isVendor: true }
        : session.user;

      // Enforce portal isolation: Do NOT let cookies bleed across portals
      if (!isRoleAllowedForOrigin(userToCheck, origin)) {
        return res.status(401).json({
          success: false,
          message: "Session is not authorized for this portal",
        });
      }

      let currentUser = await User.findById(session.user.id);
      if (!currentUser && session.user.email) {
        currentUser = await User.findOne({ email: session.user.email });
      }

      if (currentUser) {
        req.user = currentUser;
      } else {
        req.user = {
          ...session.user,
          _id: session.user.id,
          id: session.user.id,
          email: session.user.email,
          role: (session.user as any).role || "user",
          isVendor: (session.user as any).isVendor || false,
          firstName:
            (session.user as any).firstName ||
            (session.user as any).name?.split(" ")[0] ||
            "",
          lastName:
            (session.user as any).lastName ||
            (session.user as any).name?.split(" ").slice(1).join(" ") ||
            "",
          avatar: session.user.image || (session.user as any).avatar,
        };
      }

      req.vendorId = null;
      if (req.user.role === "vendor" || req.user.isVendor) {
        let vendor = await Vendor.findOne({
          userId: req.user._id || req.user.id,
        }).select("_id");
        if (vendor) {
          req.vendorId = vendor._id;
        }
      }

      return next();
    }

    // Neither valid bearer token nor valid portal cookie provided
    return res.status(401).json({
      success: false,
      message: "Not authorized, no valid session or token provided",
    });
  } catch (error: any) {
    logger.error("Auth Middleware Error:", error.message);
    return res.status(401).json({
      success: false,
      message: "Invalid session or token, authorization denied",
    });
  }
};

export const betterAuthOptionalProtect = async (req: any, _res: any, next: NextFunction) => {
  try {
    const origin = (req.headers.origin || req.headers.referer || "").toLowerCase();

    // 1. Prioritize explicit Authorization: Bearer <token>
    let bearerToken: string | undefined;
    if (req.headers.authorization?.startsWith("Bearer ")) {
      bearerToken = req.headers.authorization.split(" ")[1]?.trim();
    }

    if (bearerToken && bearerToken !== "better-auth-session") {
      const bearerUser = await resolveUserFromBearerToken(bearerToken);
      if (bearerUser && isRoleAllowedForOrigin(bearerUser, origin)) {
        req.user = bearerUser;
        return next();
      }
    }

    // 2. Fall back to Better Auth Session with origin isolation
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (session && session.user) {
      // Ignore cookie if it does not belong to the portal making the request
      if (!isRoleAllowedForOrigin(session.user, origin)) {
        return next(); // Guest user on this portal
      }

      let currentUser = await User.findById(session.user.id);
      if (!currentUser && session.user.email) {
        currentUser = await User.findOne({ email: session.user.email });
      }

      if (currentUser) {
        req.user = currentUser;
      } else {
        req.user = {
          ...session.user,
          _id: session.user.id,
          id: session.user.id,
          email: session.user.email,
          role: (session.user as any).role || "user",
          isVendor: (session.user as any).isVendor || false,
        };
      }
      return next();
    }

    next();
  } catch (error) {
    // If anything fails, treat as guest user
    next();
  }
};
