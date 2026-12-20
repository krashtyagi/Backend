import { Request, Response, NextFunction } from "express";
import homeDiscoveryService from "./homeDiscovery.service.js";
import logger from "../../shared/utils/logger.js";

export class HomeDiscoveryController {
  // Public paginated feed for /
  async getFeed(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?._id || null;
      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 2;
      const result = await homeDiscoveryService.getPaginatedFeed({
        page,
        limit,
        userId,
      });
      res.status(200).json({ success: true, ...result });
    } catch (error) {
      logger.error("Controller Error: homeDiscovery.getFeed", error);
      next(error);
    }
  }

  // Public active destination cards
  async getActiveDestinations(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = await homeDiscoveryService.getActiveDestinations();
      res.status(200).json({ success: true, count: data.length, data });
    } catch (error) {
      logger.error("Controller Error: homeDiscovery.getActiveDestinations", error);
      next(error);
    }
  }

  // Admin: Destinations CRUD
  async getAllDestinationsAdmin(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = await homeDiscoveryService.getAllDestinationsAdmin();
      res.status(200).json({ success: true, count: data.length, data });
    } catch (error) {
      logger.error("Controller Error: getAllDestinationsAdmin", error);
      next(error);
    }
  }

  async createDestination(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { name, cityQuery, imageUrl } = req.body;
      if (!name || !cityQuery || !imageUrl) {
        res.status(400).json({
          success: false,
          message: "name, cityQuery, and imageUrl are required",
        });
        return;
      }
      const data = await homeDiscoveryService.createDestination(req.body);
      res.status(201).json({
        success: true,
        message: "Destination card created",
        data,
      });
    } catch (error) {
      logger.error("Controller Error: createDestination", error);
      next(error);
    }
  }

  async updateDestination(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = await homeDiscoveryService.updateDestination(
        req.params.id as string,
        req.body
      );
      res.status(200).json({
        success: true,
        message: "Destination card updated",
        data,
      });
    } catch (error) {
      logger.error("Controller Error: updateDestination", error);
      next(error);
    }
  }

  async toggleDestinationActive(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = await homeDiscoveryService.toggleDestinationActive(
        req.params.id as string
      );
      res.status(200).json({
        success: true,
        message: `Destination ${data.isActive ? "activated" : "deactivated"}`,
        data,
      });
    } catch (error) {
      logger.error("Controller Error: toggleDestinationActive", error);
      next(error);
    }
  }

  async deleteDestination(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      await homeDiscoveryService.deleteDestination(req.params.id as string);
      res.status(200).json({
        success: true,
        message: "Destination card deleted",
      });
    } catch (error) {
      logger.error("Controller Error: deleteDestination", error);
      next(error);
    }
  }

  async reorderDestinations(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { items } = req.body;
      if (!Array.isArray(items)) {
        res.status(400).json({ success: false, message: "items array required" });
        return;
      }
      await homeDiscoveryService.reorderDestinations(items);
      res.status(200).json({ success: true, message: "Destinations reordered" });
    } catch (error) {
      logger.error("Controller Error: reorderDestinations", error);
      next(error);
    }
  }

  async resetDestinations(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = await homeDiscoveryService.resetDefaultDestinations();
      res.status(200).json({
        success: true,
        message: "Default destination cards restored",
        data,
      });
    } catch (error) {
      logger.error("Controller Error: resetDestinations", error);
      next(error);
    }
  }

  // Admin: Home Sections CRUD
  async getAllSectionsAdmin(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = await homeDiscoveryService.getAllSectionsAdmin();
      res.status(200).json({ success: true, count: data.length, data });
    } catch (error) {
      logger.error("Controller Error: getAllSectionsAdmin", error);
      next(error);
    }
  }

  async createSection(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { title, sectionType } = req.body;
      if (!title || !sectionType) {
        res.status(400).json({
          success: false,
          message: "title and sectionType are required",
        });
        return;
      }
      const data = await homeDiscoveryService.createSection(req.body);
      res.status(201).json({
        success: true,
        message: "Home section created",
        data,
      });
    } catch (error) {
      logger.error("Controller Error: homeDiscovery.createSection", error);
      next(error);
    }
  }

  async updateSection(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = await homeDiscoveryService.updateSection(
        req.params.id as string,
        req.body
      );
      res.status(200).json({
        success: true,
        message: "Home section updated",
        data,
      });
    } catch (error) {
      logger.error("Controller Error: homeDiscovery.updateSection", error);
      next(error);
    }
  }

  async toggleSectionActive(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = await homeDiscoveryService.toggleSectionActive(
        req.params.id as string
      );
      res.status(200).json({
        success: true,
        message: `Home section ${data.isActive ? "activated" : "deactivated"}`,
        data,
      });
    } catch (error) {
      logger.error("Controller Error: homeDiscovery.toggleSectionActive", error);
      next(error);
    }
  }

  async deleteSection(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      await homeDiscoveryService.deleteSection(req.params.id as string);
      res.status(200).json({
        success: true,
        message: "Home section deleted",
      });
    } catch (error) {
      logger.error("Controller Error: homeDiscovery.deleteSection", error);
      next(error);
    }
  }

  async reorderSections(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { items } = req.body;
      if (!Array.isArray(items)) {
        res.status(400).json({ success: false, message: "items array required" });
        return;
      }
      await homeDiscoveryService.reorderSections(items);
      res.status(200).json({ success: true, message: "Home sections reordered" });
    } catch (error) {
      logger.error("Controller Error: homeDiscovery.reorderSections", error);
      next(error);
    }
  }

  async resetSections(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = await homeDiscoveryService.resetDefaultSections();
      res.status(200).json({
        success: true,
        message: "Default home sections restored",
        data,
      });
    } catch (error) {
      logger.error("Controller Error: homeDiscovery.resetSections", error);
      next(error);
    }
  }

  // Admin: Search verified hotels & tour companies for curated item picking (paginated)
  async searchCatalog(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const q = (req.query.q as string) || "";
      const type = (req.query.type as string) || "all";
      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 10;
      const result = await homeDiscoveryService.searchCatalogItems({
        q,
        type,
        page,
        limit,
      });
      res.status(200).json({
        success: true,
        count: result.items.length,
        data: result.items,
        ...result,
      });
    } catch (error) {
      logger.error("Controller Error: homeDiscovery.searchCatalog", error);
      next(error);
    }
  }
}

export const homeDiscoveryController = new HomeDiscoveryController();
export default homeDiscoveryController;
