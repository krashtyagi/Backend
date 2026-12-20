import { Router } from "express";
import homeDiscoveryController from "./homeDiscovery.controller.js";
import { protect, optionalProtect } from "../../shared/middlewares/verifyToken.js";
import { authorize } from "../../shared/middlewares/roleMiddleware.js";

export const homeDiscoveryPublicRouter = Router();
homeDiscoveryPublicRouter.get("/feed", optionalProtect, homeDiscoveryController.getFeed);
homeDiscoveryPublicRouter.get("/destinations", homeDiscoveryController.getActiveDestinations);

export const homeDiscoveryAdminRouter = Router();
homeDiscoveryAdminRouter.use(protect, authorize("admin"));

homeDiscoveryAdminRouter.get("/catalog", homeDiscoveryController.searchCatalog);

homeDiscoveryAdminRouter.get("/destinations", homeDiscoveryController.getAllDestinationsAdmin);
homeDiscoveryAdminRouter.post("/destinations", homeDiscoveryController.createDestination);
homeDiscoveryAdminRouter.post("/destinations/reorder", homeDiscoveryController.reorderDestinations);
homeDiscoveryAdminRouter.post("/destinations/reset-defaults", homeDiscoveryController.resetDestinations);
homeDiscoveryAdminRouter.put("/destinations/:id", homeDiscoveryController.updateDestination);
homeDiscoveryAdminRouter.patch("/destinations/:id/toggle-active", homeDiscoveryController.toggleDestinationActive);
homeDiscoveryAdminRouter.delete("/destinations/:id", homeDiscoveryController.deleteDestination);

homeDiscoveryAdminRouter.get("/sections", homeDiscoveryController.getAllSectionsAdmin);
homeDiscoveryAdminRouter.post("/sections", homeDiscoveryController.createSection);
homeDiscoveryAdminRouter.post("/sections/reorder", homeDiscoveryController.reorderSections);
homeDiscoveryAdminRouter.post("/sections/reset-defaults", homeDiscoveryController.resetSections);
homeDiscoveryAdminRouter.put("/sections/:id", homeDiscoveryController.updateSection);
homeDiscoveryAdminRouter.patch("/sections/:id/toggle-active", homeDiscoveryController.toggleSectionActive);
homeDiscoveryAdminRouter.delete("/sections/:id", homeDiscoveryController.deleteSection);

export default homeDiscoveryPublicRouter;
