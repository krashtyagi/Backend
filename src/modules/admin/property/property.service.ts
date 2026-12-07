import mongoose from "mongoose";
import crypto from "crypto";

import Vendor from "../../vendors/vendor.model.js";
import User from "../../auth/auth.model.js";
import VendorBank from "../../vendorBank/bank.model.js";
import Hotel from "../../hotels/hotel.model.js";
import RoomType from "../../rooms/roomType.model.js";
import TourService from "../../tour/service/tourService.model.js";

import {
  sendVendorApprovalEmail,
  sendVendorRejectionEmail,
} from "../../../shared/utils/sendEmail.js";

import CabCompany from "../../cab/company/cab.model.js";
import BikeCompany from "../../bike/company/bike.model.js";
import TourCompany from "../../tour/company/tour.model.js";
import AdventureCompany from "../../adventure/category/adventure.model.js";
import Promotion from "../promotion/promotion.model.js";
import DeletedProperty from "./deletedProperty.model.js";
import cloudinary from "../../../shared/config/cloudinary.js";

const serviceModelMap: Record<string, any> = {
  hotel: Hotel,
  cab: CabCompany,
  bike: BikeCompany,
  tour: TourCompany,
  adventure: AdventureCompany,
};

export const getAllProperties = async (query: any) => {
  try {
    const { page = 1, limit = 10, status, search, serviceType } = query;

    const skip = (page - 1) * limit;

    const matchStage: any = {};

    if (status && status !== "all") {
      if (status === "active") {
        matchStage.status = { $ne: "blocked" };
      } else {
        matchStage.status = status;
      }
    }

    if (serviceType) {
      matchStage.serviceType = serviceType;
    }

    // DYNAMIC COLLECTION MAP
    const serviceCollectionMap: Record<string, string> = {
      hotel: "hotels",
      cab: "cabcompanies",
      bike: "bikecompanies",
      tour: "tourcompanies",
      adventure: "adventures",
    };

    const lookupCollection = serviceCollectionMap[serviceType] || "hotels";

    const pipeline = [
      {
        $match: matchStage,
      },

      // USER JOIN
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "user",
        },
      },

      {
        $unwind: {
          path: "$user",
          preserveNullAndEmptyArrays: true,
        },
      },

      {
        $lookup: {
          from: "hotels",
          localField: "_id",
          foreignField: "vendorId",
          as: "hotelDoc",
        },
      },
      {
        $lookup: {
          from: "cabcompanies",
          localField: "_id",
          foreignField: "vendorId",
          as: "cabDoc",
        },
      },
      {
        $lookup: {
          from: "bikecompanies",
          localField: "_id",
          foreignField: "vendorId",
          as: "bikeDoc",
        },
      },
      {
        $lookup: {
          from: "tourcompanies",
          localField: "_id",
          foreignField: "vendorId",
          as: "tourDoc",
        },
      },
      {
        $lookup: {
          from: "adventures",
          localField: "_id",
          foreignField: "vendorId",
          as: "adventureDoc",
        },
      },
      {
        $addFields: {
          business: {
            $switch: {
              branches: [
                {
                  case: { $eq: ["$serviceType", "hotel"] },
                  then: { $arrayElemAt: ["$hotelDoc", 0] },
                },
                {
                  case: { $eq: ["$serviceType", "cab"] },
                  then: { $arrayElemAt: ["$cabDoc", 0] },
                },
                {
                  case: { $eq: ["$serviceType", "bike"] },
                  then: { $arrayElemAt: ["$bikeDoc", 0] },
                },
                {
                  case: { $eq: ["$serviceType", "tour"] },
                  then: { $arrayElemAt: ["$tourDoc", 0] },
                },
                {
                  case: { $eq: ["$serviceType", "adventure"] },
                  then: { $arrayElemAt: ["$adventureDoc", 0] },
                },
              ],
              default: null,
            },
          },
        },
      },

      // SEARCH
      ...(search
        ? [
            {
              $match: {
                $or: [
                  {
                    "business.name": {
                      $regex: search,
                      $options: "i",
                    },
                  },

                  {
                    "business.city": {
                      $regex: search,
                      $options: "i",
                    },
                  },

                  {
                    "business.location.city": {
                      $regex: search,
                      $options: "i",
                    },
                  },

                  {
                    "user.firstName": {
                      $regex: search,
                      $options: "i",
                    },
                  },

                  {
                    "user.lastName": {
                      $regex: search,
                      $options: "i",
                    },
                  },

                  // SEARCH BY PROPERTY ID
                  {
                    propertyId: {
                      $regex: search,
                      $options: "i",
                    },
                  },
                ],
              },
            },
          ]
        : []),

      {
        $project: {
          _id: 1,

          propertyId: 1,

          serviceType: 1,

          businessName: {
            $ifNull: ["$business.name", "N/A"],
          },

          city: {
            $ifNull: ["$business.city", "$business.location.city"],
          },

          vendorName: {
            $trim: {
              input: {
                $concat: [
                  {
                    $ifNull: ["$user.firstName", ""],
                  },
                  " ",
                  {
                    $ifNull: ["$user.lastName", ""],
                  },
                ],
              },
            },
          },

          status: 1,

          submittedAt: 1,

          rank: {
            $ifNull: ["$business.rank", "C"],
          },

          verificationStatus: "$business.verificationStatus",

          canAssignRank: {
            $cond: [
              {
                $eq: ["$business.verificationStatus", "verified"],
              },
              true,
              false,
            ],
          },
        },
      },

      {
        $sort: {
          submittedAt: -1,
        },
      },

      {
        $facet: {
          data: [{ $skip: skip }, { $limit: Number(limit) }],

          totalCount: [
            {
              $count: "count",
            },
          ],
        },
      },
    ];

    const result = await Vendor.aggregate(pipeline as any);

    const properties = result[0].data;

    const total = result[0].totalCount[0]?.count || 0;

    return {
      properties,

      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
      },
    };
  } catch (error) {
    throw error;
  }
};

export const getPropertyDetail = async (vendorId: any, propertyId?: any) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      throw new Error("Invalid vendor ID");
    }

    const vendor = await Vendor.findById(vendorId);

    if (!vendor) {
      throw new Error("Vendor not found");
    }

    const user = await User.findById(vendor.userId);

    const bank = await VendorBank.findOne({
      vendorId,
    }).select("+accountNumber +ifscCode +upiId");

    // DYNAMIC BUSINESS FETCH - fetch all properties for this vendor
    let business: any = null;
    let allProperties: any[] = [];

    const ServiceModel = vendor.serviceType
      ? serviceModelMap[vendor.serviceType as keyof typeof serviceModelMap]
      : null;

    if (ServiceModel) {
      allProperties = await ServiceModel.find({ vendorId })
        .sort({ createdAt: -1 })
        .lean();

      if (propertyId && mongoose.Types.ObjectId.isValid(propertyId)) {
        business =
          allProperties.find(
            (p: any) => p._id.toString() === propertyId.toString(),
          ) || null;
      }

      if (!business && vendor.activePropertyId) {
        business =
          allProperties.find(
            (p: any) =>
              p._id.toString() === vendor.activePropertyId?.toString(),
          ) || null;
      }

      if (!business && allProperties.length > 0) {
        business = allProperties[0];
      }
    }

    let promotion = null;
    if (business?._id) {
      const activePromo = await Promotion.findOne({
        serviceId: business._id,
        status: "approved",
      })
        .sort({ updatedAt: -1 })
        .lean();

      if (activePromo) {
        promotion = {
          id: activePromo._id,
          rank: activePromo.rankAssigned,
          startDate: activePromo.startDate,
          endDate: activePromo.endDate,
          status: activePromo.status,
          plan: activePromo.plan,
        };
      }
    }

    return {
      businessId: business?._id || null,

      properties: allProperties.map((p: any) => ({
        _id: p._id,
        name: p.name,
        description: p.description || "",
        address: p.address,
        city:
          p.city ||
          p.address?.city ||
          p.location?.city ||
          "",
        image:
          p.images?.[0]?.url ||
          (typeof p.images?.[0] === "string" ? p.images[0] : null) ||
          null,
        images: p.images || [],
        verificationStatus: p.verificationStatus || "verified",
        isActive: p.isActive ?? false,
        rating:
          typeof p.rating === "number"
            ? p.rating
            : p.rating?.average || 0,
        createdAt: p.createdAt,
      })),

      vendor: {
        _id: vendor._id,

        propertyId: vendor.propertyId || null,

        status: vendor.status,

        submittedAt: vendor.submittedAt,

        serviceType: vendor.serviceType,

        rejectedSteps: vendor.rejectedSteps || [],

        rejectionReasons: vendor.rejectionReasons || {},
      },

      user: {
        name: user ? `${user.firstName} ${user.lastName}` : "",

        email: user?.email || "",

        phone: user?.phoneNumber || "",
      },

      businessDetails: {
        businessName: vendor.businessName,

        businessEmail: vendor.businessEmail,

        businessPhone: vendor.businessPhone,

        address: vendor.businessAddress,

        city: vendor.city,

        state: vendor.state,

        country: vendor.country,

        panNumber: vendor.panNumber,

        aadhaarNumber: vendor.aadhaarNumber,
      },

      documents: vendor.verificationDocs || [],

      bankDetails: bank
        ? {
            accountHolderName: bank.accountHolderName,

            bankName: bank.bankName,

            accountNumber: bank.accountNumber,

            ifscCode: bank.ifscCode,

            branchName: bank.branchName,

            upiId: bank.upiId,

            proof: bank.bankProof,

            verificationStatus: bank.verificationStatus,
          }
        : null,

      propertyDetails: business
        ? {
            _id: business._id,

            name: business.name,

            description: business.description,

            address: business.address,

            city: (business as any).city || (business as any)?.location?.city,

            images: business.images,

            documents: business.documents || [],

            features: (business as any).features || [],

            amenities: (business as any).amenities || [],

            accessibility: (business as any).accessibility || {},

            verificationStatus: business.verificationStatus,

            isActive: business.isActive ?? false,

            location: (business as any).location,

            createdAt: business.createdAt,

            rank: business.rank,

            isFeatured: business.isFeatured,
          }
        : null,

      promotion,
    };
  } catch (error) {
    throw error;
  }
};

export const approveVendor = async (vendorId: any, adminId: any) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      throw new Error("Invalid vendor ID");
    }

    const vendor: any = await Vendor.findById(vendorId);

    if (!vendor) {
      throw new Error("Vendor not found");
    }

    if (!vendor.isSubmitted) {
      throw new Error("Vendor has not submitted onboarding");
    }

    // AUTO VERIFY VENDOR DOCS
    if (vendor.verificationDocs && vendor.verificationDocs.length > 0) {
      vendor.verificationDocs = vendor.verificationDocs.map((doc: any) => ({
        ...doc.toObject(),
        isVerified: true,
      }));
    }

    // BANK VERIFY
    await VendorBank.findOneAndUpdate(
      { vendorId },
      {
        verificationStatus: "verified",
      },
    );

    // DYNAMIC BUSINESS FETCH
    let business: any = null;

    switch (vendor.serviceType) {
      case "hotel":
        business = await Hotel.findOne({
          vendorId,
        });
        break;

      case "cab":
        business = await CabCompany.findOne({
          vendorId,
        });
        break;

      case "bike":
        business = await BikeCompany.findOne({
          vendorId,
        });
        break;

      case "tour":
        business = await TourCompany.findOne({
          vendorId,
        });
        break;

      case "adventure":
        business = await AdventureCompany.findOne({
          vendorId,
        });
        break;

      default:
        business = null;
    }

    // VERIFY BUSINESS
    if (business) {
      business.verificationStatus = "verified";

      business.isActive = true;

      // VERIFY BUSINESS DOCS
      if (business.documents && business.documents.length > 0) {
        business.documents = business.documents.map((doc: any) => ({
          ...doc.toObject(),
          isVerified: true,
        }));
      }

      await business.save();

      // Set activePropertyId if not already set
      if (!vendor.activePropertyId) {
        vendor.activePropertyId = business._id;
      }
    }

    //GENERATE UNIQUE 6-DIGIT PROPERTY ID (only if not already set)
    if (!vendor.propertyId) {
      let uniqueId;
      let isUnique = false;

      while (!isUnique) {
        uniqueId = String(Math.floor(100000 + crypto.randomInt(900000)));
        const existing = await Vendor.findOne({ propertyId: uniqueId });
        if (!existing) isUnique = true;
      }

      vendor.propertyId = uniqueId;
    }

    // CLEAR REJECTIONS
    vendor.rejectedSteps = [];

    vendor.rejectionReasons = {};

    vendor.status = "approved";

    vendor.approvedAt = new Date();

    vendor.approvedBy = adminId;

    // SEND EMAIL
    sendVendorApprovalEmail(vendor).catch((err) => {
      console.error("Approval email failed:", err.message);
    });

    await vendor.save();

    return vendor;
  } catch (error) {
    throw error;
  }
};

export const updateBusinessRank = async (
  serviceType: any,
  businessId: any,
  rank: any,
) => {
  try {
    const validRanks = ["A", "B", "C"];

    if (!validRanks.includes(rank)) {
      throw new Error("Invalid rank value");
    }

    if (!mongoose.Types.ObjectId.isValid(businessId)) {
      throw new Error("Invalid business ID");
    }

    const BusinessModel = serviceModelMap[serviceType];

    if (!BusinessModel) {
      throw new Error("Invalid service type");
    }

    const business = await BusinessModel.findById(businessId);

    if (!business) {
      throw new Error("Business not found");
    }

    // ONLY VERIFIED BUSINESSES
    if (business.verificationStatus !== "verified") {
      throw new Error("Only verified businesses can be ranked");
    }

    // AVOID UNNECESSARY WRITE
    if (business.rank === rank) {
      return business;
    }

    business.rank = rank;

    await business.save();

    return business;
  } catch (error) {
    throw error;
  }
};

export const updatePropertyImages = async (
  identifier: any,
  payload: {
    images: any[];
    serviceType?: string;
    propertyId?: string;
  },
) => {
  try {
    const { images, serviceType, propertyId } = payload;

    if (!Array.isArray(images)) {
      throw new Error("Images array is required");
    }

    if (!mongoose.Types.ObjectId.isValid(identifier)) {
      throw new Error("Invalid ID provided");
    }

    let targetBusiness: any = null;
    let resolvedServiceType = serviceType || "hotel";

    // 1. Try finding by propertyId directly if provided
    if (propertyId && mongoose.Types.ObjectId.isValid(propertyId)) {
      const TargetModel = serviceModelMap[resolvedServiceType] || Hotel;
      targetBusiness = await TargetModel.findById(propertyId);
      if (!targetBusiness) {
        for (const [sType, Model] of Object.entries(serviceModelMap)) {
          const found = await Model.findById(propertyId);
          if (found) {
            targetBusiness = found;
            resolvedServiceType = sType;
            break;
          }
        }
      }
    }

    // 2. If not found, try finding with identifier directly as business _id
    if (!targetBusiness) {
      const DirectModel = serviceModelMap[resolvedServiceType] || Hotel;
      targetBusiness = await DirectModel.findById(identifier);
      if (!targetBusiness) {
        for (const [sType, Model] of Object.entries(serviceModelMap)) {
          const found = await Model.findById(identifier);
          if (found) {
            targetBusiness = found;
            resolvedServiceType = sType;
            break;
          }
        }
      }
    }

    // 3. If not found, identifier might be a vendorId
    if (!targetBusiness) {
      const vendor = await Vendor.findById(identifier);
      if (vendor) {
        resolvedServiceType = vendor.serviceType || resolvedServiceType;
        const ServiceModel = serviceModelMap[resolvedServiceType] || Hotel;

        if (vendor.activePropertyId) {
          targetBusiness = await ServiceModel.findById(vendor.activePropertyId);
        }
        if (!targetBusiness) {
          targetBusiness = await ServiceModel.findOne({ vendorId: vendor._id });
        }
      }
    }

    if (!targetBusiness) {
      throw new Error("Target property not found to update images");
    }

    // Cloudinary cleanup for removed images if public_id was present
    const remainingPublicIds = new Set(
      images.map((img: any) => img?.public_id).filter(Boolean),
    );
    if (Array.isArray(targetBusiness.images)) {
      for (const img of targetBusiness.images) {
        if (img?.public_id && !remainingPublicIds.has(img.public_id)) {
          try {
            await cloudinary.uploader.destroy(img.public_id, {
              resource_type: (img as any).resource_type || "image",
            });
          } catch (destroyErr) {
            // non-blocking
          }
        }
      }
    }

    targetBusiness.images = images;
    await targetBusiness.save();

    return {
      propertyId: targetBusiness._id,
      images: targetBusiness.images,
    };
  } catch (error) {
    throw error;
  }
};

export const markIssue = async (
  vendorId: any,
  step: any,
  reason: any,
  adminId: any,
) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      throw new Error("Invalid vendor ID");
    }

    if (![2, 3, 4].includes(step)) {
      throw new Error("Invalid step");
    }

    if (!reason || !reason.trim()) {
      throw new Error("Reason is required");
    }

    const vendor = await Vendor.findById(vendorId);

    if (!vendor) {
      throw new Error("Vendor not found");
    }

    if (!vendor.rejectedSteps) {
      vendor.rejectedSteps = [];
    }

    if (!vendor.rejectionReasons) {
      vendor.rejectionReasons = {};
    }

    if (!vendor.rejectedSteps.includes(step)) {
      vendor.rejectedSteps.push(step);
    }

    vendor.rejectionReasons = {
      ...(vendor.rejectionReasons || {}),

      [step]: reason.trim(),
    };

    vendor.status = "under_review";

    vendor.reviewedBy = adminId;

    vendor.reviewedAt = new Date();

    await vendor.save();

    return vendor;
  } catch (error) {
    throw error;
  }
};

export const verifySection = async (
  vendorId: any,
  step: any,
  adminId?: any,
) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      throw new Error("Invalid vendor ID");
    }

    if (![2, 3, 4].includes(step)) {
      throw new Error("Invalid step");
    }

    const vendor = await Vendor.findById(vendorId);

    if (!vendor) {
      throw new Error("Vendor not found");
    }

    if (vendor.rejectedSteps?.includes(step)) {
      vendor.rejectedSteps = vendor.rejectedSteps.filter((s) => s !== step);

      // REMOVE REASON
      if (vendor.rejectionReasons) {
        delete vendor.rejectionReasons[step];
      }
    }

    if (step === 2) {
      if (vendor.verificationDocs && vendor.verificationDocs.length > 0) {
        vendor.verificationDocs = vendor.verificationDocs.map((doc: any) => ({
          ...doc.toObject(),

          isVerified: true,
        }));
      }
    }

    if (step === 3) {
      await VendorBank.findOneAndUpdate(
        {
          vendorId,
        },

        {
          verificationStatus: "verified",
        },
      );
    }

    if (step === 4 && vendor.serviceType) {
      const BusinessModel = serviceModelMap[vendor.serviceType as keyof typeof serviceModelMap];

      if (BusinessModel) {
        const business = await BusinessModel.findOne({
          vendorId,
        });

        if (business) {
          business.verificationStatus = "verified";

          business.isActive = true;

          // VERIFY DOCS
          if (business.documents && business.documents.length > 0) {
            business.documents = business.documents.map((doc: any) => ({
              ...doc.toObject(),

              isVerified: true,
            }));
          }

          await business.save();
        }
      }
    }

    if (!vendor.rejectedSteps || vendor.rejectedSteps.length === 0) {
      vendor.status = "pending";
    }

    vendor.reviewedAt = new Date();

    await vendor.save();

    return vendor;
  } catch (error) {
    throw error;
  }
};

export const rejectVendor = async (
  vendorId: any,
  body: any,
  adminId?: any,
) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      throw new Error("Invalid vendor ID");
    }

    const vendor = await Vendor.findById(vendorId);

    if (!vendor) {
      throw new Error("Vendor not found");
    }

    if (body.rejectedSteps && body.reasons) {
      vendor.rejectedSteps = body.rejectedSteps;

      vendor.rejectionReasons = body.reasons;
    }

    if (!vendor.rejectedSteps || vendor.rejectedSteps.length === 0) {
      throw new Error("No issues found to reject");
    }

    vendor.status = "rejected";

    vendor.rejectedAt = new Date();

    vendor.reviewedAt = new Date();

    const BusinessModel = vendor.serviceType ? serviceModelMap[vendor.serviceType as keyof typeof serviceModelMap] : null;

    if (BusinessModel) {
      const business = await BusinessModel.findOne({
        vendorId,
      });

      if (business) {
        business.isActive = false;

        business.verificationStatus = "rejected";

        await business.save();
      }
    }

    if (vendor.businessEmail) {
      sendVendorRejectionEmail(vendor as any).catch((err: any) => {
        console.error("Rejection email failed:", err.message);
      });
    }

    await vendor.save();

    return vendor;
  } catch (error) {
    throw error;
  }
};

export const getPropertyListings = async (vendorId: any, propertyId?: any) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      throw new Error("Invalid vendor ID");
    }

    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      throw new Error("Vendor not found");
    }

    const { serviceType } = vendor;

    // Get the business entity
    const BusinessModel = serviceType ? serviceModelMap[serviceType as keyof typeof serviceModelMap] : null;
    if (!BusinessModel) {
      return {
        serviceType,
        businessId: null,
        businessName: null,
        listings: [],
        count: 0,
      };
    }

    let business: any = null;
    if (propertyId && mongoose.Types.ObjectId.isValid(propertyId)) {
      business = await BusinessModel.findOne({ _id: propertyId, vendorId }).lean();
    }
    if (!business && vendor.activePropertyId) {
      business = await BusinessModel.findOne({ _id: vendor.activePropertyId, vendorId }).lean();
    }
    if (!business) {
      business = await BusinessModel.findOne({ vendorId }).lean();
    }
    if (!business) {
      return {
        serviceType,
        businessId: null,
        businessName: null,
        listings: [],
        count: 0,
      };
    }

    let listings: any[] = [];

    if (serviceType === "hotel") {
      const rooms: any[] = await RoomType.find({ hotelId: business._id })
        .sort({ createdAt: -1 })
        .lean();

      listings = rooms.map((room: any) => ({
        id: room._id,
        name: room.name,
        description: room.description || "",
        basePrice: room.basePrice,
        discountPrice: room.discountPrice || 0,
        effectivePrice:
          room.discountPrice > 0 ? room.discountPrice : room.basePrice,
        capacity: room.capacity || { adults: 2, children: 0 },
        beds: room.beds || [],
        roomSizeSqm: room.roomSizeSqm || null,
        viewType: room.viewType || "none",
        amenities: room.amenities || [],
        totalRooms: room.totalRooms || 0,
        isActive: room.isActive !== false,
        images: (room.images || []).map((img: any) => ({
          url: img.url,
          public_id: img.public_id,
        })),
        createdAt: room.createdAt,
      }));
    } else if (serviceType === "tour") {
      const packages: any[] = await TourService.find({ tour: business._id })
        .sort({ createdAt: -1 })
        .lean();

      listings = packages.map((pkg: any) => ({
        id: pkg._id,
        title: pkg.title,
        description: pkg.description || "",
        destinations: pkg.destinations || [],
        duration: pkg.duration
          ? `${pkg.duration.days}D/${pkg.duration.nights}N`
          : "N/A",
        durationRaw: pkg.duration || { days: 0, nights: 0 },
        basePrice: pkg.basePrice,
        discountPrice: pkg.discountPrice || 0,
        effectivePrice:
          pkg.discountPrice > 0 ? pkg.discountPrice : pkg.basePrice,
        features: pkg.features || [],
        tourType: pkg.tourType || [],
        amenities: pkg.amenities || [],
        maxPeople: pkg.maxPeople || 10,
        isActive: pkg.isActive !== false,
        images: (pkg.images || []).map((img: any) => ({
          url: img.url,
          public_id: img.public_id,
        })),
        itinerary: pkg.itinerary || [],
        meta: pkg.meta || {},
        createdAt: pkg.createdAt,
      }));
    }

    return {
      serviceType,
      businessId: business._id,
      businessName: business.name,
      listings,
      count: listings.length,
    };
  } catch (error) {
    throw error;
  }
};

export const blockVendor = async (
  vendorId: any,
  adminId: any,
  reason: any = "",
) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      throw new Error("Invalid vendor ID");
    }

    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      throw new Error("Vendor not found");
    }

    vendor.status = "blocked";
    vendor.isBlocked = true;
    vendor.isActive = false;
    vendor.blockedAt = new Date();
    vendor.blockedBy = adminId;
    vendor.blockReason = reason || "Blocked by administrator";

    await vendor.save();

    // Deactivate associated business and sub-services based on serviceType
    switch (vendor.serviceType) {
      case "hotel": {
        const hotel = await Hotel.findOne({ vendorId });
        if (hotel) {
          hotel.isActive = false;
          await hotel.save();
          await RoomType.updateMany(
            { hotelId: hotel._id },
            { isActive: false },
          );
        }
        break;
      }
      case "tour": {
        const tour = await TourCompany.findOne({ vendorId });
        if (tour) {
          tour.isActive = false;
          await tour.save();
          await TourService.updateMany({ tour: tour._id }, { isActive: false });
        }
        break;
      }
      case "cab": {
        const cab = await CabCompany.findOne({ vendorId });
        if (cab) {
          cab.isActive = false;
          await cab.save();
          const CabService = (
            await import("../../cab/service/cabService.model.js")
          ).default;
          await CabService.updateMany(
            { companyId: cab._id },
            { isActive: false },
          );
        }
        break;
      }
      case "bike": {
        const bike = await BikeCompany.findOne({ vendorId });
        if (bike) {
          bike.isActive = false;
          await bike.save();
          const BikeService = (
            await import("../../bike/service/bikeService.model.js")
          ).default;
          await BikeService.updateMany(
            { companyId: bike._id },
            { isActive: false },
          );
        }
        break;
      }
      case "adventure": {
        const adv = await AdventureCompany.findOne({ vendorId });
        if (adv) {
          adv.isActive = false;
          await adv.save();
          const AdventureService = (
            await import("../../adventure/service/service.model.js")
          ).default;
          await AdventureService.updateMany(
            { adventureId: adv._id },
            { isActive: false },
          );
        }
        break;
      }
    }

    // Deactivate promotions
    await Promotion.updateMany({ vendorId }, { isActive: false });

    return vendor;
  } catch (error) {
    throw error;
  }
};

export const unblockVendor = async (vendorId: any, adminId: any) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      throw new Error("Invalid vendor ID");
    }

    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      throw new Error("Vendor not found");
    }

    vendor.status = "approved";
    vendor.isBlocked = false;
    vendor.isActive = true;
    vendor.isTemporarilyDisabled = false;
    vendor.blockedAt = undefined;
    vendor.blockedBy = undefined;
    vendor.blockReason = undefined;

    // If unblocked, give fresh 10 days deadline to add property if none exists
    if (!vendor.hasPropertyAdded) {
      vendor.propertyDeadlineAt = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    }

    await vendor.save();

    // Re-activate associated business and sub-services based on serviceType
    switch (vendor.serviceType) {
      case "hotel": {
        const hotel = await Hotel.findOne({ vendorId });
        if (hotel) {
          hotel.isActive = true;
          await hotel.save();
          await RoomType.updateMany({ hotelId: hotel._id }, { isActive: true });
        }
        break;
      }
      case "tour": {
        const tour = await TourCompany.findOne({ vendorId });
        if (tour) {
          tour.isActive = true;
          await tour.save();
          await TourService.updateMany({ tour: tour._id }, { isActive: true });
        }
        break;
      }
      case "cab": {
        const cab = await CabCompany.findOne({ vendorId });
        if (cab) {
          cab.isActive = true;
          await cab.save();
          const CabService = (
            await import("../../cab/service/cabService.model.js")
          ).default;
          await CabService.updateMany(
            { companyId: cab._id },
            { isActive: true },
          );
        }
        break;
      }
      case "bike": {
        const bike = await BikeCompany.findOne({ vendorId });
        if (bike) {
          bike.isActive = true;
          await bike.save();
          const BikeService = (
            await import("../../bike/service/bikeService.model.js")
          ).default;
          await BikeService.updateMany(
            { companyId: bike._id },
            { isActive: true },
          );
        }
        break;
      }
      case "adventure": {
        const adv = await AdventureCompany.findOne({ vendorId });
        if (adv) {
          adv.isActive = true;
          await adv.save();
          const AdventureService = (
            await import("../../adventure/service/service.model.js")
          ).default;
          await AdventureService.updateMany(
            { adventureId: adv._id },
            { isActive: true },
          );
        }
        break;
      }
    }

    return vendor;
  } catch (error) {
    throw error;
  }
};

export const deleteProperty = async (
  vendorId: any,
  adminId: any = null,
  reason: any = "",
) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      throw new Error("Invalid vendor ID");
    }

    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      throw new Error("Vendor not found");
    }

    const user = await User.findById(vendor.userId).select(
      "firstName lastName email phoneNumber",
    );
    let businessDoc = null;

    // Delete associated business and sub-services based on serviceType
    switch (vendor.serviceType) {
      case "hotel": {
        const hotel = await Hotel.findOne({ vendorId });
        if (hotel) {
          businessDoc = hotel;
          await RoomType.deleteMany({ hotelId: hotel._id });
          const Availability = (
            await import("../../availability/availability.model.js")
          ).default;
          await Availability.deleteMany({ hotelId: hotel._id });
          await Hotel.findByIdAndDelete(hotel._id);
        }
        break;
      }
      case "tour": {
        const tour = await TourCompany.findOne({ vendorId });
        if (tour) {
          businessDoc = tour;
          await TourService.deleteMany({ tour: tour._id });
          await TourCompany.findByIdAndDelete(tour._id);
        }
        break;
      }
      case "cab": {
        const cab = await CabCompany.findOne({ vendorId });
        if (cab) {
          businessDoc = cab;
          const CabService = (
            await import("../../cab/service/cabService.model.js")
          ).default;
          await CabService.deleteMany({ companyId: cab._id });
          await CabCompany.findByIdAndDelete(cab._id);
        }
        break;
      }
      case "bike": {
        const bike = await BikeCompany.findOne({ vendorId });
        if (bike) {
          businessDoc = bike;
          const BikeService = (
            await import("../../bike/service/bikeService.model.js")
          ).default;
          await BikeService.deleteMany({ companyId: bike._id });
          await BikeCompany.findByIdAndDelete(bike._id);
        }
        break;
      }
      case "adventure": {
        const adv = await AdventureCompany.findOne({ vendorId });
        if (adv) {
          businessDoc = adv;
          const AdventureService = (
            await import("../../adventure/service/service.model.js")
          ).default;
          await AdventureService.deleteMany({ adventureId: adv._id });
          await AdventureCompany.findByIdAndDelete(adv._id);
        }
        break;
      }
    }

    // Archive basic details into DeletedProperty model
    const vendorFullName = user
      ? `${user.firstName || ""} ${user.lastName || ""}`.trim()
      : vendor.businessName || "N/A";

    await DeletedProperty.create({
      originalVendorId: vendor._id,
      propertyId: vendor.propertyId || "",
      propertyName:
        businessDoc?.name || vendor.businessName || "Unnamed Property",
      businessName: vendor.businessName || businessDoc?.name || "N/A",
      vendorName: vendorFullName || "N/A",
      vendorEmail: user?.email || vendor.businessEmail || "",
      vendorPhone: user?.phoneNumber || vendor.businessPhone || "",
      serviceType: vendor.serviceType || "hotel",
      city:
        vendor.city ||
        (businessDoc as any)?.city ||
        (businessDoc as any)?.location?.city ||
        "N/A",
      reason: reason || "Deleted by administrator",
      deletedBy: adminId,
      deletedAt: new Date(),
    });

    await VendorBank.deleteMany({ vendorId });
    await Promotion.deleteMany({ vendorId });
    await Vendor.findByIdAndDelete(vendorId);

    return {
      success: true,
      message: "Property and vendor deleted successfully",
    };
  } catch (error) {
    throw error;
  }
};

export const getDeletedProperties = async (query: any = {}) => {
  try {
    const { page = 1, limit = 10, search, serviceType } = query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.max(1, Number(limit) || 10);
    const skip = (pageNum - 1) * limitNum;

    const filter: any = {};

    if (serviceType && serviceType !== "all") {
      filter.serviceType = serviceType;
    }

    if (search && search.trim()) {
      const reg = { $regex: search.trim(), $options: "i" };
      filter.$or = [
        { propertyName: reg },
        { businessName: reg },
        { vendorName: reg },
        { city: reg },
        { propertyId: reg },
      ];
    }

    const [items, total] = await Promise.all([
      DeletedProperty.find(filter)
        .sort({ deletedAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      DeletedProperty.countDocuments(filter),
    ]);

    return {
      items,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    };
  } catch (error) {
    throw error;
  }
};

export const cleanAllDeletedProperties = async () => {
  try {
    const result: any = await DeletedProperty.deleteMany({});
    return {
      success: true,
      deletedCount: result.deletedCount || 0,
      message: `Cleaned ${result.deletedCount || 0} deleted records`,
    };
  } catch (error) {
    throw error;
  }
};

export const deleteDeletedPropertyRecord = async (id: any) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new Error("Invalid record ID");
    }
    await DeletedProperty.findByIdAndDelete(id);
    return {
      success: true,
      message: "Record permanently removed from trash",
    };
  } catch (error) {
    throw error;
  }
};

export class PropertyService {
  getAllProperties = getAllProperties;
  getPropertyDetail = getPropertyDetail;
  approveVendor = approveVendor;
  updateBusinessRank = updateBusinessRank;
  updatePropertyImages = updatePropertyImages;
  markIssue = markIssue;
  verifySection = verifySection;
  rejectVendor = rejectVendor;
  getPropertyListings = getPropertyListings;
  blockVendor = blockVendor;
  unblockVendor = unblockVendor;
  deleteProperty = deleteProperty;
  getDeletedProperties = getDeletedProperties;
  cleanAllDeletedProperties = cleanAllDeletedProperties;
  deleteDeletedPropertyRecord = deleteDeletedPropertyRecord;
}

export const propertyService = new PropertyService();

const property_service = {
  getAllProperties,
  getPropertyDetail,
  approveVendor,
  updateBusinessRank,
  updatePropertyImages,
  markIssue,
  verifySection,
  rejectVendor,
  getPropertyListings,
  blockVendor,
  unblockVendor,
  deleteProperty,
  getDeletedProperties,
  cleanAllDeletedProperties,
  deleteDeletedPropertyRecord,
};

export default property_service;
