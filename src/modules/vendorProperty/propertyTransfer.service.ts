import mongoose from "mongoose";
import PropertyTransferRequest from "./propertyTransfer.model.js";
import Vendor from "../vendors/vendor.model.js";
import User from "../auth/auth.model.js";
import Hotel from "../hotels/hotel.model.js";
import CabCompany from "../cab/company/cab.model.js";
import BikeCompany from "../bike/company/bike.model.js";
import TourCompany from "../tour/company/tour.model.js";
import Adventure from "../adventure/category/adventure.model.js";
import Review from "../reviews/review.model.js";
import logger from "../../shared/utils/logger.js";

const SERVICE_MODELS: Record<string, any> = {
  hotel: Hotel,
  cab: CabCompany,
  bike: BikeCompany,
  tour: TourCompany,
  adventure: Adventure,
};

const MAX_PROPERTIES = 50;

/**
 * Vendor raises a request to transfer a property to another vendor account
 */
export const createTransferRequest = async (
  userId: any,
  propertyId: string,
  receiverEmail: string,
  reason: string = ""
) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(propertyId)) {
      throw new Error("Invalid property ID");
    }

    const trimmedEmail = (receiverEmail || "").trim().toLowerCase();
    if (!trimmedEmail) {
      throw new Error("Receiver email is required");
    }

    // 1. Fetch Sender Vendor
    const senderVendor = await Vendor.findOne({ userId });
    if (!senderVendor) {
      throw new Error("Sender vendor profile not found");
    }
    if (senderVendor.status !== "approved" || !senderVendor.isActive) {
      throw new Error("Only active approved vendors can transfer properties");
    }
    if (!senderVendor.serviceType) {
      throw new Error("Sender vendor has no service type configured");
    }

    const ServiceModel = SERVICE_MODELS[senderVendor.serviceType];
    if (!ServiceModel) {
      throw new Error(`Unsupported service type: ${senderVendor.serviceType}`);
    }

    // 2. Verify Property Ownership
    const property = await ServiceModel.findOne({
      _id: propertyId,
      vendorId: senderVendor._id,
    });
    if (!property) {
      throw new Error(
        "Property not found or does not belong to your vendor account"
      );
    }

    // 3. Prevent duplicate pending transfer requests for the same property
    const existingPending = await PropertyTransferRequest.findOne({
      propertyId,
      status: "pending",
    });
    if (existingPending) {
      throw new Error(
        "A transfer request is already pending for this property"
      );
    }

    // 4. Find Receiver User
    const receiverUser = await User.findOne({ email: trimmedEmail });
    if (!receiverUser) {
      throw new Error(
        `No account found with email: ${trimmedEmail}. Receiver must be registered.`
      );
    }

    // 5. Find Receiver Vendor Profile
    const receiverVendor = await Vendor.findOne({ userId: receiverUser._id });
    if (!receiverVendor) {
      throw new Error(
        "Receiver account is not registered as a vendor. Receiver must have a vendor profile."
      );
    }

    // Edge Case: Cannot transfer to self
    if (senderVendor._id.toString() === receiverVendor._id.toString()) {
      throw new Error("Cannot transfer property to your own account");
    }

    // Edge Case: Receiver must be approved & active
    if (receiverVendor.status !== "approved" || !receiverVendor.isActive) {
      throw new Error(
        "Receiver vendor account is not active or approved. Transfers can only be made to active vendors."
      );
    }

    // Edge Case (User Requirement): Both must belong to the exact same service category
    if (senderVendor.serviceType !== receiverVendor.serviceType) {
      throw new Error(
        `Category mismatch: Both sender and receiver must offer the same service type (Sender: ${senderVendor.serviceType}, Receiver: ${receiverVendor.serviceType})`
      );
    }

    // Edge Case: Receiver capacity check
    const receiverExistingCount = await ServiceModel.countDocuments({
      vendorId: receiverVendor._id,
    });
    if (receiverExistingCount >= MAX_PROPERTIES) {
      throw new Error(
        `Receiver already owns maximum allowed properties (${MAX_PROPERTIES})`
      );
    }

    // 6. Create Transfer Request
    const transferRequest = await PropertyTransferRequest.create({
      propertyId: property._id,
      propertyName: property.name || "Unnamed Property",
      serviceType: senderVendor.serviceType,
      senderVendorId: senderVendor._id,
      senderUserId: senderVendor.userId,
      receiverVendorId: receiverVendor._id,
      receiverUserId: receiverVendor.userId,
      receiverEmail: trimmedEmail,
      status: "pending",
      reason: reason.trim(),
    });

    return transferRequest;
  } catch (error) {
    logger.error("Service Error: createTransferRequest", error);
    throw error;
  }
};

/**
 * Get transfer requests for the logged-in vendor (both sent and received)
 */
export const getVendorTransferRequests = async (userId: any) => {
  try {
    const vendor = await Vendor.findOne({ userId });
    if (!vendor) throw new Error("Vendor profile not found");

    const sentRequests = await PropertyTransferRequest.find({
      senderVendorId: vendor._id,
    })
      .sort({ createdAt: -1 })
      .lean();

    const receivedRequests = await PropertyTransferRequest.find({
      receiverVendorId: vendor._id,
    })
      .sort({ createdAt: -1 })
      .lean();

    return {
      sent: sentRequests,
      received: receivedRequests,
    };
  } catch (error) {
    logger.error("Service Error: getVendorTransferRequests", error);
    throw error;
  }
};

/**
 * Vendor cancels their pending transfer request
 */
export const cancelTransferRequest = async (userId: any, requestId: string) => {
  try {
    const vendor = await Vendor.findOne({ userId });
    if (!vendor) throw new Error("Vendor profile not found");

    const request = await PropertyTransferRequest.findOne({
      _id: requestId,
      senderVendorId: vendor._id,
      status: "pending",
    });

    if (!request) {
      throw new Error("Pending transfer request not found or unauthorized");
    }

    request.status = "cancelled";
    await request.save();

    return { success: true, message: "Transfer request cancelled" };
  } catch (error) {
    logger.error("Service Error: cancelTransferRequest", error);
    throw error;
  }
};

/**
 * Admin: List all property transfer requests with filtering & pagination
 */
export const getAdminTransferRequests = async (query: any = {}) => {
  try {
    const { page = 1, limit = 10, status, search, serviceType } = query;
    const skip = (Number(page) - 1) * Number(limit);

    const filter: any = {};
    if (status && status !== "all") {
      filter.status = status;
    }
    if (serviceType && serviceType !== "all") {
      filter.serviceType = serviceType;
    }
    if (search) {
      filter.$or = [
        { propertyName: { $regex: search, $options: "i" } },
        { receiverEmail: { $regex: search, $options: "i" } },
      ];
    }

    const [total, requests] = await Promise.all([
      PropertyTransferRequest.countDocuments(filter),
      PropertyTransferRequest.find(filter)
        .populate("senderUserId", "firstName lastName email phoneNumber")
        .populate("receiverUserId", "firstName lastName email phoneNumber")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
    ]);

    return {
      requests,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)) || 1,
      },
    };
  } catch (error) {
    logger.error("Service Error: getAdminTransferRequests", error);
    throw error;
  }
};

/**
 * Admin: Verify and Approve a Property Transfer Request
 */
export const approveTransferRequest = async (
  requestId: string,
  adminId: any,
  adminRemark: string = ""
) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(requestId)) {
      throw new Error("Invalid request ID");
    }

    const request = await PropertyTransferRequest.findById(requestId);
    if (!request) {
      throw new Error("Transfer request not found");
    }
    if (request.status !== "pending") {
      throw new Error(`Request is already ${request.status}`);
    }

    const ServiceModel = SERVICE_MODELS[request.serviceType];
    if (!ServiceModel) {
      throw new Error(`Unsupported service type: ${request.serviceType}`);
    }

    // 1. Fetch Property
    const property = await ServiceModel.findById(request.propertyId);
    if (!property) {
      throw new Error("Property to transfer no longer exists");
    }

    // Verify sender still owns the property
    if (property.vendorId.toString() !== request.senderVendorId.toString()) {
      throw new Error("Property is no longer owned by the sender vendor");
    }

    // 2. Fetch Receiver Vendor & verify active
    const receiverVendor = await Vendor.findById(request.receiverVendorId);
    if (!receiverVendor || receiverVendor.status !== "approved" || !receiverVendor.isActive) {
      throw new Error("Receiver vendor is no longer active or approved");
    }

    // Check receiver serviceType match
    if (receiverVendor.serviceType !== request.serviceType) {
      throw new Error("Receiver service type no longer matches property service type");
    }

    // 3. REASSIGN PROPERTY to Receiver
    property.vendorId = receiverVendor._id;
    await property.save();

    // 4. Update Reviews companyId / vendorId
    await Review.updateMany(
      { companyId: property._id },
      { vendorId: receiverVendor._id }
    );

    // 5. Update Sender activePropertyId and properties status
    const senderVendor = await Vendor.findById(request.senderVendorId);
    if (senderVendor) {
      const senderRemainingCount = await ServiceModel.countDocuments({
        vendorId: senderVendor._id,
      });

      if (
        senderVendor.activePropertyId?.toString() === property._id.toString()
      ) {
        if (senderRemainingCount > 0) {
          const nextProp = await ServiceModel.findOne({
            vendorId: senderVendor._id,
          });
          senderVendor.activePropertyId = nextProp ? nextProp._id : null;
        } else {
          senderVendor.activePropertyId = null;
        }
      }

      // If sender now has 0 properties, set 10-day deadline
      if (senderRemainingCount === 0) {
        senderVendor.hasPropertyAdded = false;
        senderVendor.propertyDeadlineAt = new Date(
          Date.now() + 10 * 24 * 60 * 60 * 1000
        );
      }

      await senderVendor.save();
    }

    // 6. Update Receiver activePropertyId
    receiverVendor.hasPropertyAdded = true;
    receiverVendor.isTemporarilyDisabled = false;
    if (!receiverVendor.activePropertyId) {
      receiverVendor.activePropertyId = property._id;
    }
    await receiverVendor.save();

    // 7. Mark Request as Approved
    request.status = "approved";
    request.adminRemark = adminRemark.trim() || "Approved by administrator";
    request.reviewedBy = adminId;
    request.reviewedAt = new Date();
    await request.save();

    return {
      success: true,
      message: "Property transferred successfully",
      data: request,
    };
  } catch (error) {
    logger.error("Service Error: approveTransferRequest", error);
    throw error;
  }
};

/**
 * Admin: Reject a Property Transfer Request
 */
export const rejectTransferRequest = async (
  requestId: string,
  adminId: any,
  adminRemark: string = ""
) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(requestId)) {
      throw new Error("Invalid request ID");
    }

    const request = await PropertyTransferRequest.findById(requestId);
    if (!request) {
      throw new Error("Transfer request not found");
    }
    if (request.status !== "pending") {
      throw new Error(`Request is already ${request.status}`);
    }

    request.status = "rejected";
    request.adminRemark = adminRemark.trim() || "Rejected by administrator";
    request.reviewedBy = adminId;
    request.reviewedAt = new Date();
    await request.save();

    return {
      success: true,
      message: "Property transfer request rejected",
      data: request,
    };
  } catch (error) {
    logger.error("Service Error: rejectTransferRequest", error);
    throw error;
  }
};
