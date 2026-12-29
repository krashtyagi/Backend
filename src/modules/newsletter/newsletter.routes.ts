import { Router } from "express";
import newsletterController from "./newsletter.controller.js";
import { protect } from "../../shared/middlewares/verifyToken.js";
import { authorize } from "../../shared/middlewares/roleMiddleware.js";

export const newsletterPublicRouter = Router();
newsletterPublicRouter.post("/subscribe", newsletterController.subscribe);

export const newsletterAdminRouter = Router();
newsletterAdminRouter.use(protect, authorize("admin"));
newsletterAdminRouter.get("/subscribers", newsletterController.listAdmin);
newsletterAdminRouter.patch("/subscribers/:id", newsletterController.updateStatus);
newsletterAdminRouter.delete("/subscribers/:id", newsletterController.remove);

export default newsletterPublicRouter;
