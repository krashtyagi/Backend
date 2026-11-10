import { Request, Response } from "express";
import { SessionService } from "./session.service.js";
import logger from "../../../shared/utils/logger.js";

const sessionService = new SessionService();

export class SessionController {
  /**
   * GET /api/v1/admin/sessions
   * List all active sessions across all users & vendors
   */
  public getAllSessions = async (req: Request, res: Response): Promise<any> => {
    try {
      const { page, limit, search, role, deviceType } = req.query;

      const result = await sessionService.getAllSessions({
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        search: typeof search === "string" ? search : undefined,
        role: typeof role === "string" ? role : undefined,
        deviceType: typeof deviceType === "string" ? deviceType : undefined,
      });

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      logger.error("Error fetching admin sessions:", error.message);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to fetch active sessions",
      });
    }
  };

  /**
   * GET /api/v1/admin/sessions/user/:userId
   * List all active sessions for a specific user
   */
  public getUserSessions = async (req: Request, res: Response): Promise<any> => {
    try {
      const userId = Array.isArray(req.params.userId)
        ? req.params.userId[0]
        : req.params.userId;
      if (!userId) {
        return res.status(400).json({
          success: false,
          message: "User ID is required",
        });
      }

      const sessions = await sessionService.getUserSessions(userId);

      return res.status(200).json({
        success: true,
        data: {
          userId,
          total: sessions.length,
          sessions,
        },
      });
    } catch (error: any) {
      logger.error("Error fetching user sessions:", error.message);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to fetch user sessions",
      });
    }
  };

  /**
   * DELETE /api/v1/admin/sessions/:sessionId
   * Terminate/revoke an individual session
   */
  public revokeSession = async (req: Request, res: Response): Promise<any> => {
    try {
      const sessionId = Array.isArray(req.params.sessionId)
        ? req.params.sessionId[0]
        : req.params.sessionId;
      if (!sessionId) {
        return res.status(400).json({
          success: false,
          message: "Session ID is required",
        });
      }

      const revoked = await sessionService.revokeSession(sessionId);
      if (!revoked) {
        return res.status(404).json({
          success: false,
          message: "Session not found or already expired",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Device session revoked successfully",
      });
    } catch (error: any) {
      logger.error("Error revoking session:", error.message);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to revoke session",
      });
    }
  };

  /**
   * DELETE /api/v1/admin/sessions/user/:userId
   * Force sign out a user from all devices
   */
  public revokeAllUserSessions = async (req: Request, res: Response): Promise<any> => {
    try {
      const userId = Array.isArray(req.params.userId)
        ? req.params.userId[0]
        : req.params.userId;
      if (!userId) {
        return res.status(400).json({
          success: false,
          message: "User ID is required",
        });
      }

      const count = await sessionService.revokeAllUserSessions(userId);

      return res.status(200).json({
        success: true,
        message: `Terminated ${count} active session(s) across all devices`,
        count,
      });
    } catch (error: any) {
      logger.error("Error revoking all user sessions:", error.message);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to revoke user sessions",
      });
    }
  };

  /**
   * GET /api/v1/admin/sessions/my-sessions
   * List sessions for the current authenticated admin
   */
  public getMySessions = async (req: Request, res: Response): Promise<any> => {
    try {
      const userId = (req as any).user?._id || (req as any).user?.id;
      if (!userId) {
        return res.status(400).json({
          success: false,
          message: "User ID could not be identified",
        });
      }

      const sessions = await sessionService.getUserSessions(userId.toString());

      let currentToken = "";
      if (req.headers.authorization?.startsWith("Bearer ")) {
        currentToken = req.headers.authorization.split(" ")[1]?.trim();
      }

      const sessionsWithCurrent = sessions.map((s: any) => ({
        ...s,
        isCurrent: Boolean(
          currentToken && (s.token === currentToken || s.id === currentToken || s._id === currentToken)
        ),
      }));

      // If no session explicitly matched currentToken, tag the first/newest session as current
      if (sessionsWithCurrent.length > 0 && !sessionsWithCurrent.some((s) => s.isCurrent)) {
        sessionsWithCurrent[0].isCurrent = true;
      }

      const page = req.query.page ? Math.max(1, Number(req.query.page)) : undefined;
      const limit = req.query.limit ? Math.max(1, Math.min(100, Number(req.query.limit))) : undefined;

      const total = sessionsWithCurrent.length;
      let pagedSessions = sessionsWithCurrent;
      if (page && limit) {
        const skip = (page - 1) * limit;
        pagedSessions = sessionsWithCurrent.slice(skip, skip + limit);
      }

      return res.status(200).json({
        success: true,
        data: {
          userId,
          total,
          sessions: pagedSessions,
          pagination: {
            page: page || 1,
            limit: limit || total,
            total,
            totalPages: limit ? Math.ceil(total / limit) || 1 : 1,
          },
        },
      });
    } catch (error: any) {
      logger.error("Error fetching my sessions:", error.message);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to fetch user sessions",
      });
    }
  };

  /**
   * DELETE /api/v1/admin/sessions/revoke-other-sessions
   * Revoke all other sessions except the current one
   */
  public revokeOtherSessions = async (req: Request, res: Response): Promise<any> => {
    try {
      const userId = (req as any).user?._id || (req as any).user?.id;
      if (!userId) {
        return res.status(400).json({
          success: false,
          message: "User ID could not be identified",
        });
      }

      let currentToken = "";
      if (req.headers.authorization?.startsWith("Bearer ")) {
        currentToken = req.headers.authorization.split(" ")[1]?.trim();
      }

      const count = await sessionService.revokeOtherSessions(userId.toString(), currentToken);

      return res.status(200).json({
        success: true,
        message: `Revoked ${count} other active session(s)`,
        data: { revokedCount: count },
      });
    } catch (error: any) {
      logger.error("Error revoking other sessions:", error.message);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to revoke other sessions",
      });
    }
  };
}
