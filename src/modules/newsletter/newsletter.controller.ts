import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import newsletterService from "./newsletter.service.js";
import logger from "../../shared/utils/logger.js";

export class NewsletterController {
  async subscribe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, source } = req.body || {};
      const result = await newsletterService.subscribe(email, source || "footer");

      res.status(result.alreadySubscribed ? 200 : 201).json({
        success: true,
        alreadySubscribed: result.alreadySubscribed,
        resubscribed: result.resubscribed,
        message: result.alreadySubscribed
          ? "You're already subscribed to Trivllo travel deals!"
          : result.resubscribed
            ? "Welcome back! Your newsletter subscription is active again."
            : "Thank you! You've been subscribed for exclusive travel deals.",
        data: {
          email: result.subscriber.email,
          status: result.subscriber.status,
          subscribedAt: result.subscriber.subscribedAt,
        },
      });
    } catch (error) {
      logger.error("Controller Error: newsletter.subscribe", error);
      next(error);
    }
  }

  async listAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 20;
      const search = String(req.query.search || "");
      const status = String(req.query.status || "all");
      const data = await newsletterService.listAdmin({ page, limit, search, status });
      res.status(200).json({ success: true, ...data });
    } catch (error) {
      logger.error("Controller Error: newsletter.listAdmin", error);
      next(error);
    }
  }

  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id || "");
      const { status } = req.body || {};
      if (!mongoose.isValidObjectId(id)) {
        res.status(400).json({ success: false, message: "Invalid subscriber ID" });
        return;
      }
      if (status !== "subscribed" && status !== "unsubscribed") {
        res.status(400).json({
          success: false,
          message: "status must be 'subscribed' or 'unsubscribed'",
        });
        return;
      }
      const updated = await newsletterService.updateStatus(id, status);
      if (!updated) {
        res.status(404).json({ success: false, message: "Subscriber not found" });
        return;
      }
      res.status(200).json({ success: true, data: updated });
    } catch (error) {
      logger.error("Controller Error: newsletter.updateStatus", error);
      next(error);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id || "");
      if (!mongoose.isValidObjectId(id)) {
        res.status(400).json({ success: false, message: "Invalid subscriber ID" });
        return;
      }
      const deleted = await newsletterService.deleteSubscriber(id);
      if (!deleted) {
        res.status(404).json({ success: false, message: "Subscriber not found" });
        return;
      }
      res.status(200).json({ success: true, message: "Subscriber removed" });
    } catch (error) {
      logger.error("Controller Error: newsletter.remove", error);
      next(error);
    }
  }
}

export const newsletterController = new NewsletterController();
export default newsletterController;
