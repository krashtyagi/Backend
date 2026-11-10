import mongoose from "mongoose";
import { UAParser } from "ua-parser-js";
import User from "../../auth/auth.model.js";
import Session from "../../auth/session.model.js";

export function parseUserAgent(uaString?: string) {
  if (!uaString) {
    return {
      browser: "Unknown Browser",
      browserVersion: "",
      os: "Unknown OS",
      osVersion: "",
      deviceType: "desktop",
      deviceModel: "Unknown Device",
      deviceVendor: "",
    };
  }

  const parser = new UAParser(uaString);
  const result = parser.getResult();

  const browser = result.browser.name || "Unknown Browser";
  const browserVersion = result.browser.major || result.browser.version || "";
  const os = result.os.name || "Unknown OS";
  const osVersion = result.os.version || "";
  
  let deviceType = result.device.type || "desktop";
  if (!result.device.type) {
    const lower = uaString.toLowerCase();
    if (lower.includes("mobile") || lower.includes("android") || lower.includes("iphone")) {
      deviceType = "mobile";
    } else if (lower.includes("ipad") || lower.includes("tablet")) {
      deviceType = "tablet";
    }
  }

  const deviceModel = result.device.model || "";
  const deviceVendor = result.device.vendor || "";

  return {
    browser,
    browserVersion,
    os,
    osVersion,
    deviceType,
    deviceModel,
    deviceVendor,
  };
}

export class SessionService {
  private getSessionCollection() {
    if (!mongoose.connection.db) {
      throw new Error("Database not connected");
    }
    return mongoose.connection.db.collection("session");
  }

  private getUserCollection() {
    if (!mongoose.connection.db) {
      throw new Error("Database not connected");
    }
    return mongoose.connection.db.collection("user");
  }

  /**
   * Get all active sessions across all users & vendors with pagination, search, and device parsing
   */
  public async getAllSessions(params: {
    page?: number;
    limit?: number;
    search?: string;
    role?: string;
    deviceType?: string;
  }) {
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.max(1, Math.min(200, Number(params.limit) || 20));
    const skip = (page - 1) * limit;

    const now = new Date();

    // Base query: non-expired sessions
    const query: any = {
      expiresAt: { $gt: now },
    };

    // If device type filter is provided, filter via userAgent regex in MongoDB query
    if (params.deviceType && params.deviceType !== "all") {
      const dt = params.deviceType.toLowerCase();
      if (dt === "mobile") {
        query.userAgent = { $regex: "mobile|android|iphone", $options: "i" };
      } else if (dt === "tablet") {
        query.userAgent = { $regex: "ipad|tablet", $options: "i" };
      } else if (dt === "desktop") {
        query.userAgent = { $not: { $regex: "mobile|android|iphone|ipad|tablet", $options: "i" } };
      }
    }

    // If role or search is provided, find matching user IDs first
    if ((params.role && params.role !== "all") || params.search) {
      const userMatch: any = {};
      if (params.role && params.role !== "all") {
        userMatch.role = params.role;
      }
      if (params.search) {
        const s = params.search.trim();
        userMatch.$or = [
          { email: { $regex: s, $options: "i" } },
          { firstName: { $regex: s, $options: "i" } },
          { lastName: { $regex: s, $options: "i" } },
          { phoneNumber: { $regex: s, $options: "i" } },
        ];
      }

      const matchedUsers = await User.find(userMatch).select("_id").lean();
      const matchedUserIds = matchedUsers.map((u: any) => u._id.toString());

      const orConditions: any[] = [];
      if (matchedUserIds.length > 0) {
        orConditions.push(
          { userId: { $in: matchedUserIds } },
          {
            userId: {
              $in: matchedUserIds
                .filter((id) => mongoose.isValidObjectId(id))
                .map((id) => new mongoose.Types.ObjectId(id)),
            },
          }
        );
      }

      if (params.search) {
        const s = params.search.trim();
        orConditions.push(
          { ipAddress: { $regex: s, $options: "i" } },
          { userAgent: { $regex: s, $options: "i" } }
        );
      }

      if (orConditions.length > 0) {
        query.$or = orConditions;
      } else {
        // If searching and no users/ips matched, force empty result
        query.userId = "__no_match_found__";
      }
    }

    const totalActiveSessions = await Session.countDocuments({ expiresAt: { $gt: now } });
    const totalFiltered = await Session.countDocuments(query);

    // Fetch ONLY the limited slice directly from MongoDB
    const rawSessions = (await Session
      .find(query)
      .sort({ updatedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean()) as any[];

    // Collect userIds ONLY from the fetched page slice
    const userIds = [...new Set(rawSessions.map((s) => s.userId?.toString()).filter(Boolean))];

    // Fetch user details only for these specific userIds
    const mongooseUsers = await User.find({
      _id: { $in: userIds.filter((id) => mongoose.isValidObjectId(id)) },
    }).select("firstName lastName email role avatar phoneNumber");

    const userMap = new Map<string, any>();
    for (const u of mongooseUsers) {
      userMap.set(u._id.toString(), {
        _id: u._id.toString(),
        email: u.email,
        name: [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        role: u.role || "user",
        avatar: u.avatar,
        phoneNumber: u.phoneNumber,
      });
    }

    // Check better-auth "user" collection for any remaining userIds
    const missingUserIds = userIds.filter((id) => !userMap.has(id));
    if (missingUserIds.length > 0) {
      const betterAuthUsers = await this.getUserCollection()
        .find({
          $or: [
            { id: { $in: missingUserIds } },
            { _id: { $in: missingUserIds.map((id) => (mongoose.isValidObjectId(id) ? new mongoose.Types.ObjectId(id) : id)) } },
          ],
        })
        .toArray();

      for (const bu of betterAuthUsers) {
        const id = bu.id || bu._id?.toString();
        userMap.set(id, {
          _id: id,
          email: bu.email,
          name: bu.name || [bu.firstName, bu.lastName].filter(Boolean).join(" ") || bu.email,
          firstName: bu.firstName,
          lastName: bu.lastName,
          role: bu.role || "user",
          avatar: bu.image || bu.avatar,
          phoneNumber: bu.phoneNumber,
        });
      }
    }

    // Format the sessions
    const formattedSessions = rawSessions.map((session) => {
      const user = userMap.get(session.userId?.toString()) || {
        _id: session.userId?.toString() || "",
        email: "Unknown User",
        name: "Unknown User",
        role: "user",
      };

      const device = parseUserAgent(session.userAgent);

      return {
        _id: session._id?.toString() || session.id,
        id: session.id || session._id?.toString(),
        token: session.token,
        userId: session.userId?.toString(),
        ipAddress: session.ipAddress || "Unknown IP",
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        expiresAt: session.expiresAt,
        device,
        user,
      };
    });

    return {
      sessions: formattedSessions,
      stats: {
        totalActiveSessions,
        totalFiltered,
        uniqueUsersCount: new Set(rawSessions.map((s) => s.userId?.toString())).size,
      },
      pagination: {
        page,
        limit,
        total: totalFiltered,
        totalPages: Math.ceil(totalFiltered / limit) || 1,
        pages: Math.ceil(totalFiltered / limit) || 1,
      },
    };
  }

  /**
   * Get active sessions for a specific user ID
   */
  public async getUserSessions(userId: string) {
    const sessionCol = this.getSessionCollection();
    const now = new Date();

    const query: any = {
      userId: userId,
      expiresAt: { $gt: now },
    };

    // If userId might be stored as an ObjectId
    const orQuery: any[] = [{ userId: userId }];
    if (mongoose.isValidObjectId(userId)) {
      orQuery.push({ userId: new mongoose.Types.ObjectId(userId) });
    }

    const sessions = (await Session
      .find({
        $or: orQuery,
        expiresAt: { $gt: now },
      })
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean()) as any[];

    return sessions.map((session) => {
      const device = parseUserAgent(session.userAgent);
      return {
        _id: session._id?.toString() || session.id,
        id: session.id || session._id?.toString(),
        token: session.token,
        userId: session.userId?.toString(),
        ipAddress: session.ipAddress || "Unknown IP",
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        expiresAt: session.expiresAt,
        device,
      };
    });
  }

  /**
   * Revoke an individual session
   */
  public async revokeSession(sessionId: string) {
    const orClauses: any[] = [{ id: sessionId }, { token: sessionId }];
    if (mongoose.isValidObjectId(sessionId)) {
      orClauses.push({ _id: new mongoose.Types.ObjectId(sessionId) });
    }

    const result = await Session.deleteOne({ $or: orClauses });
    return result.deletedCount > 0;
  }

  /**
   * Revoke other sessions for a specific user except current token
   */
  public async revokeOtherSessions(userId: string, currentToken?: string) {
    const orClauses: any[] = [{ userId: userId }];
    if (mongoose.isValidObjectId(userId)) {
      orClauses.push({ userId: new mongoose.Types.ObjectId(userId) });
    }

    const query: any = {
      $or: orClauses,
    };

    if (currentToken && currentToken !== "better-auth-session") {
      query.token = { $ne: currentToken };
    }

    const result = await Session.deleteMany(query);
    return result.deletedCount;
  }

  /**
   * Revoke all sessions for a specific user (Force sign out everywhere)
   */
  public async revokeAllUserSessions(userId: string) {
    const orClauses: any[] = [{ userId: userId }];
    if (mongoose.isValidObjectId(userId)) {
      orClauses.push({ userId: new mongoose.Types.ObjectId(userId) });
    }

    const result = await Session.deleteMany({ $or: orClauses });
    return result.deletedCount;
  }
}
