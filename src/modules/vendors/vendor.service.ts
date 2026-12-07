import crypto from "crypto";
import Vendor from "./vendor.model.js";
import VendorBank from "../vendorBank/bank.model.js";
import User from "../../modules/auth/auth.model.js";

import Hotel from "../hotels/hotel.model.js";
import CabCompany from "../cab/company/cab.model.js";
import BikeCompany from "../bike/company/bike.model.js";
import TourCompany from "../tour/company/tour.model.js";
import Adventure from "../adventure/category/adventure.model.js";

import RoomType from "../rooms/roomType.model.js";
import CabService from "../cab/service/cabService.model.js";
import BikeService from "../bike/service/bikeService.model.js";
import AdventureService from "../adventure/service/service.model.js";
import TourService from "../tour/service/tourService.model.js";
import Promotion from "../admin/promotion/promotion.model.js";

const SERVICE_MODELS: Record<string, any> = {
  hotel: Hotel,
  cab: CabCompany,
  bike: BikeCompany,
  tour: TourCompany,
  adventure: Adventure,
};

import {
  sendAdminVendorNotificationEmail,
  sendVendorSubmissionConfirmationEmail,
} from "../../shared/utils/sendEmail.js";

import logger from "../../shared/utils/logger.js";
import cloudinary from "../../shared/config/cloudinary.js";

export const getVendorMe = async (userId: any) => {
  try {
    // USER
    const user = await User.findById(userId).select("firstName lastName email");

    if (!user) {
      throw new Error("User not found");
    }

    // VENDOR
    const vendor = await Vendor.findOne({ userId });

    if (!vendor) {
      return {
        vendor: {
          vendorId: null,
          propertyId: null,
          status: "draft",
          currentStep: 1,
          registrationStep: 1,
          rejectedSteps: [],
          rejectionReasons: {},
          isSubmitted: false,
          serviceType: "hotel",
          logo: user.avatar || null,
          hasPropertyAdded: false,
          skippedBankDetails: false,
          skippedPropertyDetails: false,
          isTemporarilyDisabled: false,
          propertyDeadlineAt: null,
          daysRemaining: null,
        },
        businessDetails: null,
        serviceDetails: null,
        approvedData: null,
        bankDetails: null,
        bankStatus: "not_added",
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          role: "vendor",
          isVendor: true,
        },
      };
    }

    // SERVICE MODEL
    const ServiceModel = vendor.serviceType ? (SERVICE_MODELS as any)[vendor.serviceType] : null;

    // CHECK IF VENDOR ALREADY OWNS PROPERTIES (handles existing vendors)
    const existingPropertyCount = ServiceModel ? await ServiceModel.countDocuments({ vendorId: vendor._id }) : 0;

    if (existingPropertyCount > 0) {
      if (!vendor.hasPropertyAdded || vendor.isTemporarilyDisabled) {
        vendor.hasPropertyAdded = true;
        vendor.isTemporarilyDisabled = false;
        vendor.propertyDeadlineAt = undefined;
        if (vendor.status === "blocked" && vendor.blockReason?.includes("10 days")) {
          vendor.status = "approved";
          vendor.isActive = true;
          vendor.isBlocked = false;
          vendor.blockReason = undefined;
        }
        await vendor.save();
      }
    } else if (vendor.propertyDeadlineAt && new Date() > new Date(vendor.propertyDeadlineAt)) {
      if (vendor.status !== "blocked" && !vendor.isTemporarilyDisabled) {
        vendor.isTemporarilyDisabled = true;
        vendor.status = "blocked";
        vendor.isActive = false;
        vendor.isBlocked = true;
        vendor.blockReason = "Account temporarily disabled: No property added within 10 days of registration";
        vendor.blockedAt = new Date();
        await vendor.save();
      }
    }

    // BANK
    const bank = await VendorBank.findOne({
      vendorId: vendor._id,
      isActive: true,
    }).select("+accountNumber +ifscCode +upiId");

    let serviceData = null;

    // FETCH SERVICE DATA using activePropertyId (with auto-migration)
    if (ServiceModel) {
      if (vendor.activePropertyId) {
        serviceData = await ServiceModel.findById(vendor.activePropertyId);
      }
      // Auto-migrate: if no activePropertyId or property not found, find first active property
      if (!serviceData) {
        serviceData = await ServiceModel.findOne({
          vendorId: vendor._id,
          isActive: true,
        });
        if (serviceData && !vendor.activePropertyId) {
          vendor.activePropertyId = serviceData._id;
          await vendor.save();
        }
      }
    }

    // DYNAMIC SERVICE DETAILS
    let serviceDetails = null;

    if (serviceData) {
      switch (vendor.serviceType) {
        // HOTEL
        case "hotel":
          serviceDetails = {
            serviceType: "hotel",

            id: serviceData._id,
            name: serviceData.name,
            description: serviceData.description,

            address: serviceData.address,
            city: serviceData.city,

            images: serviceData.images || [],
            documents: serviceData.documents || [],

            amenities: serviceData.amenities || [],

            accessibility: serviceData.accessibility || {},

            rating: serviceData.rating || 0,
            numReviews: serviceData.numReviews || 0,

            verificationStatus: serviceData.verificationStatus,
            rank: serviceData.rank,
            isFeatured: serviceData.isFeatured,
          };

          break;

        // CAB
        case "cab":
          serviceDetails = {
            serviceType: "cab",

            id: serviceData._id,
            name: serviceData.name,
            description: serviceData.description,

            location: serviceData.location || {},
            address: serviceData.address,

            coordinates: serviceData.coordinates || {},

            images: serviceData.images || [],
            documents: serviceData.documents || [],

            features: serviceData.features || [],

            rating: serviceData.rating || {},

            verificationStatus: serviceData.verificationStatus,
            rank: serviceData.rank,
            isFeatured: serviceData.isFeatured,
          };

          break;

        // BIKE
        case "bike":
          serviceDetails = {
            serviceType: "bike",

            id: serviceData._id,
            name: serviceData.name,
            description: serviceData.description,

            location: serviceData.location || {},
            address: serviceData.address,

            coordinates: serviceData.coordinates || {},

            images: serviceData.images || [],
            documents: serviceData.documents || [],

            features: serviceData.features || [],

            rentalPolicies: serviceData.rentalPolicies || {},

            rating: serviceData.rating || {},

            verificationStatus: serviceData.verificationStatus,
            rank: serviceData.rank,
            isFeatured: serviceData.isFeatured,
          };

          break;

        // TOUR
        case "tour":
          serviceDetails = {
            serviceType: "tour",

            id: serviceData._id,
            name: serviceData.name,
            description: serviceData.description,

            location: serviceData.location || {},
            address: serviceData.address,

            coordinates: serviceData.coordinates || {},

            // images: serviceData.images || [],
            // documents: serviceData.documents || [],

            features: serviceData.features || [],
            tags: serviceData.tags || [],

            rating: serviceData.rating || {},

            verificationStatus: serviceData.verificationStatus,
            rank: serviceData.rank,
            isFeatured: serviceData.isFeatured,
          };

          break;

        // ADVENTURE
        case "adventure":
          serviceDetails = {
            serviceType: "adventure",

            id: serviceData._id,
            name: serviceData.name,
            description: serviceData.description,

            category: serviceData.category,

            location: serviceData.location || {},
            address: serviceData.address,

            coordinates: serviceData.coordinates || {},

            images: serviceData.images || [],
            documents: serviceData.documents || [],

            features: serviceData.features || [],

            priceRange: serviceData.priceRange || {},

            rating: serviceData.rating || {},

            verificationStatus: serviceData.verificationStatus,
            rank: serviceData.rank,
            isFeatured: serviceData.isFeatured,
          };

          break;

        default:
          serviceDetails = null;
      }
    }

    // BASE RESPONSE
    const response: any = {
      vendor: {
        vendorId: vendor._id,
        propertyId: vendor.propertyId || null,
        status: vendor.status,
        currentStep: vendor.currentStep,
        registrationStep: vendor.registrationStep,
        rejectedSteps: vendor.rejectedSteps || [],
        rejectionReasons: vendor.rejectionReasons || {},
        isSubmitted: vendor.isSubmitted,
        logo:
          vendor.logo?.url ||
          (typeof vendor.logo === "string" ? vendor.logo : user.avatar || null),
        serviceType: vendor.serviceType,
        hasPropertyAdded: Boolean(vendor.hasPropertyAdded || serviceData || existingPropertyCount > 0),
        skippedBankDetails: vendor.skippedBankDetails ?? false,
        skippedPropertyDetails: vendor.skippedPropertyDetails ?? false,
        isTemporarilyDisabled: vendor.isTemporarilyDisabled ?? false,
        propertyDeadlineAt: existingPropertyCount > 0 ? null : (vendor.propertyDeadlineAt || null),
        daysRemaining:
          existingPropertyCount > 0 || !vendor.propertyDeadlineAt
            ? null
            : Math.max(0, Math.ceil((new Date(vendor.propertyDeadlineAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))),
      },

      businessDetails: {
        businessName: vendor.businessName,
        businessEmail: vendor.businessEmail,
        businessPhone: vendor.businessPhone,
        logo:
          vendor.logo?.url ||
          (typeof vendor.logo === "string" ? vendor.logo : user.avatar || null),
        address: vendor.businessAddress,
        city: vendor.city,
        state: vendor.state,
        country: vendor.country,
      },

      bankDetails: bank
        ? {
            accountHolderName: bank.accountHolderName,
            bankName: bank.bankName,
            accountNumber: bank.accountNumber,
            ifscCode: bank.ifscCode,
            branchName: bank.branchName,
            upiId: bank.upiId,
            verificationStatus: bank.verificationStatus,
            bankProof: bank.bankProof,
            adminRemark: bank.adminRemark,
          }
        : null,
      bankStatus: bank ? bank.verificationStatus : "not_added",

      serviceDetails,
    };

    // APPROVED DATA
    if (vendor.status === "approved") {
      // Count total properties for this vendor
      const propertyCount = ServiceModel
        ? await ServiceModel.countDocuments({ vendorId: vendor._id, isActive: true })
        : 0;

      response.approvedData = {
        vendorName: `${user.firstName || ""} ${user.lastName || ""}`.trim(),

        vendorEmail: user.email,

        propertyId: vendor.propertyId || null,

        businessName: vendor.businessName,
        businessEmail: vendor.businessEmail,
        logo:
          vendor.logo?.url ||
          (typeof vendor.logo === "string" ? vendor.logo : user.avatar || null),

        serviceType: vendor.serviceType,

        companyId: serviceData?._id || null,
        hotelId: serviceData?._id || null,
        cabId: serviceData?._id || null,
        bikeId: serviceData?._id || null,
        tourId: serviceData?._id || null,
        adventureId: serviceData?._id || null,
        serviceName: serviceData?.name || null,
        activePropertyId: vendor.activePropertyId || null,
        propertyCount,
      };
    }

    return response;
  } catch (error) {
    throw error;
  }
};

export const createVendorProfile = async (userId: any, vendorData: any) => {
  try {
    const vendor = await Vendor.findOne({ userId });

    if (!vendor) {
      throw new Error("Vendor not found. Please verify OTP first.");
    }

    if (vendor.isSubmitted && vendor.status !== "rejected") {
      throw new Error("Already submitted. Cannot edit.");
    }

    if (vendor.currentStep !== 1 && vendor.status !== "rejected") {
      throw new Error("Invalid step flow");
    }

    if (vendor.status === "rejected" && !vendor.rejectedSteps.includes(2)) {
      throw new Error("Fix required step first");
    }

    Object.assign(vendor, {
      serviceType: vendorData.serviceType,
      businessName: vendorData.businessName,
      businessEmail: vendorData.businessEmail,
      businessPhone: vendorData.businessPhone,
      businessAddress: vendorData.businessAddress,
      city: vendorData.city,
      state: vendorData.state,
      country: vendorData.country,
      panNumber: vendorData.panNumber,
      aadhaarNumber: vendorData.aadhaarNumber,
      verificationDocs: vendorData.verificationDocs,
    });

    //STEP UPDATE
    vendor.currentStep = 2;
    vendor.registrationStep = Math.max(vendor.registrationStep, 2);

    if (vendor.rejectedSteps?.includes(2)) {
      vendor.rejectedSteps = vendor.rejectedSteps.filter((s) => s !== 2);
    }

    if (vendor.rejectionReasons) {
      delete vendor.rejectionReasons["2"];
    }

    if (!vendor.rejectedSteps || vendor.rejectedSteps.length === 0) {
      vendor.status = "draft";
    }

    await vendor.save();

    return vendor;
  } catch (error) {
    logger.error("Service Error: createVendorProfile", error);
    throw error;
  }
};

// Skip Bank Details during onboarding
export const skipBankDetails = async (vendor: any) => {
  try {
    vendor.skippedBankDetails = true;
    if (vendor.currentStep <= 2) {
      vendor.currentStep = 3;
      vendor.registrationStep = Math.max(vendor.registrationStep, 3);
    }
    await vendor.save();
    return vendor;
  } catch (error) {
    logger.error("Service Error: skipBankDetails", error);
    throw error;
  }
};

// Skip Property Details during onboarding
export const skipPropertyDetails = async (vendor: any) => {
  try {
    if (!vendor.businessName || !vendor.serviceType) {
      throw new Error("Please complete business profile first");
    }

    vendor.skippedPropertyDetails = true;
    vendor.hasPropertyAdded = false;
    // Set 10-day deadline
    if (!vendor.propertyDeadlineAt) {
      vendor.propertyDeadlineAt = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    }
    vendor.currentStep = 4;
    vendor.registrationStep = 4;
    vendor.isSubmitted = true;
    vendor.submittedAt = new Date();
    vendor.status = "approved";
    vendor.approvedAt = new Date();

    if (!vendor.propertyId) {
      let uniqueId = "";
      let isUnique = false;
      while (!isUnique) {
        uniqueId = String(Math.floor(100000 + crypto.randomInt(900000)));
        const existing = await Vendor.findOne({ propertyId: uniqueId });
        if (!existing) isUnique = true;
      }
      vendor.propertyId = uniqueId;
    }

    await vendor.save();
    return vendor;
  } catch (error) {
    logger.error("Service Error: skipPropertyDetails", error);
    throw error;
  }
};

export const submitVendor = async (vendor: any) => {
  try {
    if (vendor.isSubmitted && vendor.status === "approved") {
      return vendor;
    }

    if (!vendor.serviceType || !vendor.businessName) {
      throw new Error("Incomplete vendor profile");
    }

    // Check if property was added
    const ServiceModel = (SERVICE_MODELS as any)[vendor.serviceType];
    let propertyDoc: any = null;
    if (ServiceModel) {
      propertyDoc = await ServiceModel.findOne({ vendorId: vendor._id });
    }

    if (propertyDoc) {
      vendor.hasPropertyAdded = true;
      vendor.skippedPropertyDetails = false;
      if (!vendor.activePropertyId) {
        vendor.activePropertyId = propertyDoc._id;
      }
    } else {
      vendor.hasPropertyAdded = false;
      vendor.skippedPropertyDetails = true;
      if (!vendor.propertyDeadlineAt) {
        vendor.propertyDeadlineAt = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
      }
    }

    // Generate unique 6-digit property ID if not set
    if (!vendor.propertyId) {
      let uniqueId = "";
      let isUnique = false;
      while (!isUnique) {
        uniqueId = String(Math.floor(100000 + crypto.randomInt(900000)));
        const existing = await Vendor.findOne({ propertyId: uniqueId });
        if (!existing) isUnique = true;
      }
      vendor.propertyId = uniqueId;
    }

    vendor.currentStep = 4;
    vendor.registrationStep = 4;
    vendor.isSubmitted = true;
    vendor.submittedAt = new Date();
    vendor.status = "approved";
    vendor.approvedAt = new Date();

    await vendor.save();

    let hotel = null;
    if (vendor.serviceType === "hotel" && propertyDoc) {
      hotel = propertyDoc;
    }
    //send email to admin and vendor
    Promise.all([
      sendAdminVendorNotificationEmail(vendor, hotel),
      sendVendorSubmissionConfirmationEmail(vendor),
    ]).catch((err) => {
      console.error("Email sending failed:", err.message);
    });

    return vendor;
  } catch (error) {
    logger.error("Service Error: submitVendor", error);
    throw error;
  }
};

// Get vendor profile by User ID
export const getVendorByUserId = async (userId: any) => {
  try {
    return await Vendor.findOne({ userId }).lean();
  } catch (error) {
    logger.error("Service Error: getVendorByUserId", error);
    throw error;
  }
};

// Get vendor's my listing data with services and subservices
export const getVendorMyListing = async (userId: any) => {
  try {
    // 1. Get User
    const user = await User.findById(userId).select("firstName lastName email");
    if (!user) {
      throw new Error("User not found");
    }

    // 2. Get Vendor
    const vendor = await Vendor.findOne({ userId });
    if (!vendor) {
      throw new Error("Vendor not found");
    }

    // 3. Get Bank details
    const bank = await VendorBank.findOne({
      vendorId: vendor._id,
      isActive: true,
    }).select("+accountNumber +ifscCode +upiId");

    // 4. Get main service data (using activePropertyId)
    const ServiceModel = vendor.serviceType ? (SERVICE_MODELS as any)[vendor.serviceType] : null;
    let serviceData: any = null;
    if (ServiceModel) {
      if (vendor.activePropertyId) {
        serviceData = await ServiceModel.findById(vendor.activePropertyId);
      }
      if (!serviceData) {
        serviceData = await ServiceModel.findOne({
          vendorId: vendor._id,
          isActive: true,
        });
        if (serviceData && !vendor.activePropertyId) {
          vendor.activePropertyId = serviceData._id;
          await vendor.save();
        }
      }
    }

    // 5. Get subservices based on serviceType
    let subServices: any[] = [];
    if (serviceData) {
      switch (vendor.serviceType) {
        case "hotel":
          const roomTypes = await RoomType.find({
            hotelId: serviceData._id,
            isActive: true,
          }).select("name basePrice discountPrice capacity isActive");
          subServices = roomTypes.map((rt: any) => ({
            id: rt._id,
            name: rt.name,
            basePrice: rt.basePrice,
            discountPrice: rt.discountPrice,
            capacity: rt.capacity,
            isActive: rt.isActive,
          }));
          break;

        case "cab":
          const cabServices = await CabService.find({
            cab: serviceData._id,
            isActive: true,
          }).select("title carName cabType capacity basePrice isActive");
          subServices = cabServices.map((cs: any) => ({
            id: cs._id,
            name: cs.title,
            carName: cs.carName,
            cabType: cs.cabType,
            capacity: cs.capacity,
            basePrice: cs.basePrice,
            isActive: cs.isActive,
          }));
          break;

        case "bike":
          const bikeServices = await BikeService.find({
            bike: serviceData._id,
            isActive: true,
          }).select("title bikeName bikeType pricePerDay isActive");
          subServices = bikeServices.map((bs: any) => ({
            id: bs._id,
            name: bs.title,
            bikeName: bs.bikeName,
            bikeType: bs.bikeType,
            pricePerDay: bs.pricePerDay,
            isActive: bs.isActive,
          }));
          break;

        case "adventure":
          const adventureServices = await AdventureService.find({
            adventure: serviceData._id,
            isActive: true,
          }).select("title type basePrice isActive");
          subServices = adventureServices.map((asItem: any) => ({
            id: asItem._id,
            name: asItem.title,
            type: asItem.type,
            basePrice: asItem.basePrice,
            isActive: asItem.isActive,
          }));
          break;

        case "tour":
          const tourServices = await TourService.find({
            tour: serviceData._id,
            isActive: true,
          }).select("title duration basePrice isActive");
          subServices = tourServices.map((ts: any) => ({
            id: ts._id,
            name: ts.title,
            duration: ts.duration,
            basePrice: ts.basePrice,
            isActive: ts.isActive,
          }));
          break;

        default:
          subServices = [];
      }
    }

    return {
      vendor: {
        vendorId: vendor._id,
        propertyId: vendor.propertyId || null,
        name: `${user.firstName || ""} ${user.lastName || ""}`.trim(),
        email: user.email,
        businessName: vendor.businessName,
        serviceType: vendor.serviceType,
        status: vendor.status,
      },
      bankDetails: bank
        ? {
            accountHolderName: bank.accountHolderName,
            bankName: bank.bankName,
            accountNumber: bank.accountNumber,
            ifscCode: bank.ifscCode,
            branchName: bank.branchName,
            upiId: bank.upiId,
            verificationStatus: bank.verificationStatus,
          }
        : null,
      serviceDetails: serviceData
        ? {
            id: serviceData._id,
            name: serviceData.name,
            description: serviceData.description,
            address: serviceData.address,
            city:
              serviceData.city ||
              (serviceData.location ? serviceData.location.city : null),
            rating:
              typeof serviceData.rating === "number"
                ? serviceData.rating
                : serviceData.rating
                  ? serviceData.rating.average
                  : 0,
            verificationStatus: serviceData.verificationStatus,
            isActive: serviceData.isActive,
            advertisementImage: serviceData.advertisementImage || null,
            images: serviceData.images || [],
          }
        : null,
      subServices,
    };
  } catch (error) {
    logger.error("Service Error: getVendorMyListing", error);
    throw error;
  }
};

export const applyForPromotion = async (userId: any, plan: any) => {
  try {
    const vendor = await Vendor.findOne({ userId });
    if (!vendor) {
      throw new Error("Vendor profile not found");
    }

    if (vendor.status !== "approved") {
      throw new Error("Only approved vendors can apply for promotion");
    }

    // Find the vendor's active service listing
    const ServiceModel = vendor.serviceType ? (SERVICE_MODELS as any)[vendor.serviceType] : null;
    if (!ServiceModel) {
      throw new Error("Invalid vendor service type");
    }

    const serviceData = await ServiceModel.findOne({
      vendorId: vendor._id,
      isActive: true,
    });

    if (!serviceData) {
      throw new Error("No active listing found to promote");
    }

    // Check for existing pending promotion request
    const existingPending = await Promotion.findOne({
      vendorId: vendor._id,
      serviceId: serviceData._id,
      status: "pending",
    });

    if (existingPending) {
      throw new Error(
        "You already have a pending promotion request under review",
      );
    }

    // Check if they already have an active promotion of this exact plan
    const existingApproved = await Promotion.findOne({
      vendorId: vendor._id,
      serviceId: serviceData._id,
      plan: plan,
      status: "approved",
    });

    if (existingApproved) {
      throw new Error(`This listing is already active on the ${plan} plan`);
    }

    const promotion = await Promotion.create({
      vendorId: vendor._id,
      serviceType: vendor.serviceType,
      serviceId: serviceData._id,
      plan: plan,
      status: "pending",
    });

    return promotion;
  } catch (error) {
    logger.error("Service Error: applyForPromotion", error);
    throw error;
  }
};

export const getMyPromotionRequests = async (userId: any) => {
  try {
    const vendor = await Vendor.findOne({ userId });
    if (!vendor) {
      throw new Error("Vendor profile not found");
    }

    const requests = await Promotion.find({ vendorId: vendor._id })
      .sort({ createdAt: -1 })
      .lean();

    return requests;
  } catch (error) {
    logger.error("Service Error: getMyPromotionRequests", error);
    throw error;
  }
};

export const getPropertySettings = async (userId: any) => {
  try {
    const vendor = await Vendor.findOne({ userId });
    if (!vendor) {
      throw new Error("Vendor profile not found");
    }

    const ServiceModel = vendor.serviceType ? (SERVICE_MODELS as any)[vendor.serviceType] : null;
    if (!ServiceModel) {
      throw new Error(`Unsupported service type: ${vendor.serviceType}`);
    }

    let serviceData: any = null;
    if (vendor.activePropertyId) {
      serviceData = await ServiceModel.findById(vendor.activePropertyId);
    }
    if (!serviceData) {
      serviceData = await ServiceModel.findOne({
        vendorId: vendor._id,
        isActive: true,
      });
      if (serviceData && !vendor.activePropertyId) {
        vendor.activePropertyId = serviceData._id;
        await vendor.save();
      }
    }

    if (!serviceData) {
      throw new Error("Property listing not found for this vendor");
    }

    const addr = serviceData.address;
    const addrString =
      typeof addr === "string"
        ? addr
        : addr?.formattedAddress || addr?.streetAddress || "";

    return {
      serviceType: vendor.serviceType,
      propertyId: serviceData._id,
      name: serviceData.name,
      description: serviceData.description || "",
      address: addrString,
      addressDetails: typeof addr === "object" ? addr : null,
      city: addr?.city || serviceData.city || serviceData.location?.city || "",
      areaName: addr?.areaName || "",
      district: addr?.district || "",
      state: addr?.state || serviceData.location?.state || "",
      postalCode: addr?.postalCode || "",
      country: addr?.country || serviceData.location?.country || "India",
      landmark: addr?.landmark || "",
      buildingName: addr?.buildingName || "",
      doorNumber: addr?.doorNumber || "",
      directions: addr?.directions || "",
      formattedAddress: addr?.formattedAddress || addrString || "",
      coordinates:
        serviceData.coordinates ||
        serviceData.location?.coordinates ||
        addr?.location?.coordinates ||
        null,
      images: serviceData.images || [],
      amenities: serviceData.amenities || serviceData.features || [],
      locationHistory: serviceData.locationHistory || [],
      advertisementImage: serviceData.advertisementImage || null,
    };
  } catch (error) {
    logger.error("Service Error: getPropertySettings", error);
    throw error;
  }
};

export const updatePropertySettings = async (userId: any, payload: any) => {
  try {
    const vendor = await Vendor.findOne({ userId });
    if (!vendor) {
      throw new Error("Vendor profile not found");
    }

    const ServiceModel = vendor.serviceType ? (SERVICE_MODELS as any)[vendor.serviceType] : null;
    if (!ServiceModel) {
      throw new Error(`Unsupported service type: ${vendor.serviceType}`);
    }

    let serviceData: any = null;
    if (vendor.activePropertyId) {
      serviceData = await ServiceModel.findById(vendor.activePropertyId);
    }
    if (!serviceData) {
      serviceData = await ServiceModel.findOne({
        vendorId: vendor._id,
        isActive: true,
      });
      if (serviceData && !vendor.activePropertyId) {
        vendor.activePropertyId = serviceData._id;
        await vendor.save();
      }
    }

    if (!serviceData) {
      throw new Error("Property listing not found for this vendor");
    }

    const {
      description,
      images,
      amenities,
      features,
      address,
      city,
      state,
      country,
      areaName,
      district,
      postalCode,
      landmark,
      buildingName,
      doorNumber,
      directions,
      formattedAddress,
      coordinates,
      lat,
      lng,
    } = payload;

    // Check if location changed to record in locationHistory
    const currentAddrObj =
      typeof serviceData.address === "object" && serviceData.address !== null
        ? serviceData.address
        : null;
    const currentAddress = (
      currentAddrObj?.formattedAddress ||
      currentAddrObj?.streetAddress ||
      serviceData.address ||
      ""
    ).trim();
    const currentCity = (
      currentAddrObj?.city ||
      serviceData.city ||
      serviceData.location?.city ||
      ""
    ).trim();
    const newAddress = address !== undefined ? address.trim() : currentAddress;
    const newCity = city !== undefined ? city.trim() : currentCity;

    const locationChanged =
      (address !== undefined && newAddress !== currentAddress) ||
      (city !== undefined &&
        newCity.toLowerCase() !== currentCity.toLowerCase()) ||
      areaName !== undefined ||
      lat !== undefined ||
      lng !== undefined;

    if (locationChanged) {
      if (!serviceData.locationHistory) {
        serviceData.locationHistory = [];
      }
      serviceData.locationHistory.unshift({
        address: currentAddrObj || currentAddress,
        city: currentCity,
        state: serviceData.location?.state || currentAddrObj?.state || "",
        country:
          serviceData.location?.country || currentAddrObj?.country || "India",
        coordinates:
          serviceData.coordinates ||
          serviceData.location?.coordinates ||
          currentAddrObj?.location?.coordinates ||
          null,
        changedAt: new Date(),
      });
    }

    // Update basic fields if provided
    if (description !== undefined) serviceData.description = description.trim();
    if (images !== undefined && Array.isArray(images)) {
      if (
        serviceData.images &&
        Array.isArray(serviceData.images) &&
        serviceData.images.length > 0
      ) {
        const remainingPublicIds = new Set(
          images.map((img: any) => img?.public_id).filter(Boolean),
        );
        for (const img of serviceData.images) {
          if (img?.public_id && !remainingPublicIds.has(img.public_id)) {
            try {
              await cloudinary.uploader.destroy(img.public_id, {
                resource_type: (img as any).resource_type || "image",
              });
            } catch (destroyErr) {
              logger.warn(
                "Could not delete removed property image from Cloudinary",
                destroyErr,
              );
            }
          }
        }
      }
      serviceData.images = images;
    }
    if (amenities !== undefined) serviceData.amenities = amenities;
    if (features !== undefined) serviceData.features = features;

    // Determine normalized coordinates
    let resolvedLng = 72.8777;
    let resolvedLat = 19.076;
    if (coordinates && Array.isArray(coordinates) && coordinates.length >= 2) {
      resolvedLng = Number(coordinates[0]) || 72.8777;
      resolvedLat = Number(coordinates[1]) || 19.076;
    } else if (lat !== undefined && lng !== undefined) {
      resolvedLat = Number(lat) || 19.076;
      resolvedLng = Number(lng) || 72.8777;
    } else if (serviceData.location?.coordinates?.length >= 2) {
      resolvedLng = serviceData.location.coordinates[0];
      resolvedLat = serviceData.location.coordinates[1];
    } else if (serviceData.coordinates?.lat && serviceData.coordinates?.lng) {
      resolvedLat = serviceData.coordinates.lat;
      resolvedLng = serviceData.coordinates.lng;
    }

    // Build rich address object
    const updatedAddrObj = {
      buildingName:
        buildingName !== undefined
          ? buildingName
          : currentAddrObj?.buildingName || "",
      doorNumber:
        doorNumber !== undefined
          ? doorNumber
          : currentAddrObj?.doorNumber || "",
      streetAddress:
        address !== undefined
          ? address
          : currentAddrObj?.streetAddress || currentAddress,
      areaName:
        areaName !== undefined ? areaName : currentAddrObj?.areaName || "",
      city: newCity || currentCity,
      district:
        district !== undefined ? district : currentAddrObj?.district || "",
      state:
        state !== undefined
          ? state
          : currentAddrObj?.state || serviceData.location?.state || "",
      postalCode:
        postalCode !== undefined
          ? postalCode
          : currentAddrObj?.postalCode || "",
      country:
        country !== undefined
          ? country
          : currentAddrObj?.country || serviceData.location?.country || "India",
      countryCode: "IN",
      landmark:
        landmark !== undefined ? landmark : currentAddrObj?.landmark || "",
      directions:
        directions !== undefined
          ? directions
          : currentAddrObj?.directions || "",
      formattedAddress:
        formattedAddress !== undefined
          ? formattedAddress
          : address || currentAddress || newCity,
      location: {
        type: "Point",
        coordinates: [resolvedLng, resolvedLat],
      },
    };

    if (!updatedAddrObj.formattedAddress) {
      const parts = [
        updatedAddrObj.doorNumber,
        updatedAddrObj.buildingName,
        updatedAddrObj.streetAddress,
        updatedAddrObj.areaName,
        updatedAddrObj.landmark,
        updatedAddrObj.city,
        updatedAddrObj.district,
        updatedAddrObj.state,
        updatedAddrObj.postalCode,
        updatedAddrObj.country,
      ].filter(Boolean);
      updatedAddrObj.formattedAddress = parts.join(", ");
    }

    serviceData.address = updatedAddrObj;

    // Handle hotel vs tour vs other model specifics for city/coordinates
    if (vendor.serviceType === "hotel") {
      serviceData.city = newCity;
      serviceData.location = {
        type: "Point",
        coordinates: [resolvedLng, resolvedLat],
      };
    } else {
      // Tour, Cab, Bike, Adventure models
      if (!serviceData.location) serviceData.location = {};
      serviceData.location.city = newCity;
      if (state !== undefined) serviceData.location.state = state.trim();
      if (country !== undefined) serviceData.location.country = country.trim();
      serviceData.coordinates = {
        lat: resolvedLat,
        lng: resolvedLng,
      };
    }

    await serviceData.save();

    return {
      serviceType: vendor.serviceType,
      propertyId: serviceData._id,
      name: serviceData.name,
      description: serviceData.description,
      address: updatedAddrObj.streetAddress || updatedAddrObj.formattedAddress,
      addressDetails: updatedAddrObj,
      city: newCity,
      areaName: updatedAddrObj.areaName,
      district: updatedAddrObj.district,
      state: serviceData.location?.state || updatedAddrObj.state,
      postalCode: updatedAddrObj.postalCode,
      country: serviceData.location?.country || updatedAddrObj.country,
      coordinates: serviceData.coordinates ||
        serviceData.location?.coordinates || [resolvedLng, resolvedLat],
      images: serviceData.images,
      amenities: serviceData.amenities || serviceData.features || [],
      locationHistory: serviceData.locationHistory || [],
    };
  } catch (error) {
    logger.error("Service Error: updatePropertySettings", error);
    throw error;
  }
};

export class VendorService {
  async getVendorMe(userId: any) {
    return getVendorMe(userId);
  }

  async createVendorProfile(userId: any, vendorData: any) {
    return createVendorProfile(userId, vendorData);
  }

  async submitVendor(vendor: any) {
    return submitVendor(vendor);
  }

  async skipBankDetails(vendor: any) {
    return skipBankDetails(vendor);
  }

  async skipPropertyDetails(vendor: any) {
    return skipPropertyDetails(vendor);
  }

  async getVendorByUserId(userId: any) {
    return getVendorByUserId(userId);
  }

  async getVendorMyListing(userId: any) {
    return getVendorMyListing(userId);
  }

  async applyForPromotion(userId: any, plan: any) {
    return applyForPromotion(userId, plan);
  }

  async getMyPromotionRequests(userId: any) {
    return getMyPromotionRequests(userId);
  }

  async getPropertySettings(userId: any) {
    return getPropertySettings(userId);
  }

  async updatePropertySettings(userId: any, payload: any) {
    return updatePropertySettings(userId, payload);
  }
}

export const vendorService = new VendorService();

export default vendorService;
