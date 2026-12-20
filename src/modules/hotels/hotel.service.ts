import mongoose from "mongoose";
import cloudinary from "../../shared/config/cloudinary.js";
import Vendor from "../vendors/vendor.model.js";
import Hotel from "./hotel.model.js";
import RoomType from "../rooms/roomType.model.js";
import Availability from "../availability/availability.model.js";
import Tax from "../admin/tax/tax.model.js";
import Booking from "../bookings/booking.model.js";
import Favorite from "../favorites/favorite.model.js";
import Review from "../reviews/review.model.js";
import logger from "../../shared/utils/logger.js";
import popularSectionService from "../popularSections/popularSection.service.js";

const optimizeCloudinary = (url: string, transform = "f_auto,q_auto") => {
  if (!url || typeof url !== "string" || !url.includes("res.cloudinary.com") || (!url.includes("/image/upload/") && !url.includes("/upload/"))) {
    return url;
  }
  const marker = url.includes("/image/upload/") ? "/image/upload/" : "/upload/";
  if (url.includes(`${marker}${transform}/`)) return url;
  return url.replace(marker, `${marker}${transform}/`);
};

// helper function to attach isFavorite flag to hotels
const attachFavoriteFlag = async (hotels: any[], userId: any) => {
  if (!userId || hotels.length === 0) {
    hotels.forEach((hotel: any) => (hotel.isFavorite = false));
    return hotels;
  }

  const hotelIds = hotels.map((h: any) => h._id);

  const favorites = await Favorite.find({
    user: userId,
    itemType: "hotel",
    itemId: { $in: hotelIds },
  }).select("itemId");

  const favoriteSet = new Set(favorites.map((fav) => fav.itemId.toString()));

  hotels.forEach((hotel: any) => {
    hotel.isFavorite = favoriteSet.has(hotel._id.toString());
  });

  return hotels;
};


export const createHotel = async (vendor: any, hotelData: any) => {
  try {
    if (vendor.isSubmitted && vendor.status !== "rejected") {
      throw new Error("Already submitted. Cannot edit.");
    }

    //STEP VALIDATION
    if (vendor.currentStep !== 3 && vendor.status !== "rejected") {
      throw new Error("Invalid step flow");
    }

    //REJECTION FLOW
    if (vendor.status === "rejected" && vendor.rejectedStep !== 4) {
      throw new Error("Fix required step first");
    }

    // Normalize rich address payload
    const city = (hotelData.city || hotelData.hotelCity || "").trim();
    const location = hotelData.location || {
      type: "Point",
      coordinates: [72.8777, 19.0760],
    };

    let addressObj;
    if (typeof hotelData.address === "object" && hotelData.address !== null) {
      addressObj = {
        buildingName: hotelData.address.buildingName || hotelData.buildingName || "",
        doorNumber: hotelData.address.doorNumber || hotelData.doorNumber || "",
        streetAddress: hotelData.address.streetAddress || hotelData.address.address || hotelData.hotelAddress || "",
        areaName: hotelData.address.areaName || hotelData.areaName || "",
        city: hotelData.address.city || city || "Default City",
        district: hotelData.address.district || hotelData.district || "",
        state: hotelData.address.state || hotelData.state || "",
        postalCode: hotelData.address.postalCode || hotelData.postalCode || "",
        country: hotelData.address.country || hotelData.country || "India",
        countryCode: hotelData.address.countryCode || hotelData.countryCode || "IN",
        landmark: hotelData.address.landmark || hotelData.landmark || "",
        directions: hotelData.address.directions || hotelData.directions || "",
        formattedAddress: hotelData.address.formattedAddress || hotelData.formattedAddress || "",
        location: hotelData.address.location || location,
        placeId: hotelData.address.placeId || "",
        timeZone: hotelData.address.timeZone || "",
      };
    } else {
      const rawAddr = (hotelData.address || hotelData.hotelAddress || "").trim();
      addressObj = {
        buildingName: hotelData.buildingName || "",
        doorNumber: hotelData.doorNumber || "",
        streetAddress: rawAddr,
        areaName: hotelData.areaName || "",
        city: city || "Default City",
        district: hotelData.district || "",
        state: hotelData.state || "",
        postalCode: hotelData.postalCode || "",
        country: hotelData.country || "India",
        countryCode: "IN",
        landmark: hotelData.landmark || "",
        directions: hotelData.directions || "",
        formattedAddress: rawAddr || city,
        location: location,
      };
    }

    // Ensure formattedAddress is ready
    if (!addressObj.formattedAddress) {
      const parts = [
        addressObj.doorNumber,
        addressObj.buildingName,
        addressObj.streetAddress,
        addressObj.areaName,
        addressObj.landmark,
        addressObj.city,
        addressObj.district,
        addressObj.state,
        addressObj.postalCode,
        addressObj.country,
      ].filter(Boolean);
      addressObj.formattedAddress = parts.join(", ");
    }

    const cleanedPayload = {
      ...hotelData,
      address: addressObj,
      city: addressObj.city || city,
      location: addressObj.location || location,
    };

    //CHECK EXISTING HOTEL
    let hotel = await Hotel.findOne({ vendorId: vendor._id });

    if (hotel) {
      // update existing
      Object.assign(hotel, cleanedPayload);
      hotel.verificationStatus = "pending";
      await hotel.save();
    } else {
      hotel = await Hotel.create({
        ...cleanedPayload,
        vendorId: vendor._id,
        verificationStatus: "pending",
        isActive: false,
      });
    }

    //STEP UPDATE
    vendor.currentStep = 4;
    vendor.registrationStep = Math.max(vendor.registrationStep, 4);

    // Set activePropertyId to this hotel
    vendor.activePropertyId = hotel._id;

    //reset rejection
    if (vendor.status === "rejected") {
      vendor.status = "draft";
      vendor.rejectedStep = null;
      vendor.adminRemark = null;
    }

    await vendor.save();

    return hotel;
  } catch (error) {
    logger.error("Service Error: createHotel", error);
    throw error;
  }
};


// get all hotels with filters, add rank
export const getAllHotels = async (query: any = {}, userId: any = null) => {
  try {
    const {
      city,
      checkIn,
      checkOut,
      minRating,
      minPrice,
      maxPrice,
      amenities,
      minSize,
      maxSize,
      adults,
      children,
      lat,
      lng,
      maxDistance,
      page = 1,
      limit = 10,
    }: any = query;

    if (!city) throw new Error("City is required");

    const pageNum = Number(page) || 1;
    const limitNum = Number(limit) || 10;
    const skip = (pageNum - 1) * limitNum;

    const amenityArray = amenities
      ? Array.isArray(amenities)
        ? amenities
        : amenities.split(",")
      : null;

    let startDate: any = null;
    let endDate: any = null;
    let nights = 1;

    if (checkIn && checkOut) {
      startDate = new Date(checkIn);
      endDate = new Date(checkOut);

      startDate.setUTCHours(0, 0, 0, 0);
      endDate.setUTCHours(0, 0, 0, 0);

      nights = Math.max(
        1,
        Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)),
      );
    }

    const cityRegex = { $regex: city.trim(), $options: "i" };
    const locationMatch = {
      $or: [
        { "address.city": cityRegex },
        { "address.areaName": cityRegex },
        { "address.district": cityRegex },
        { "address.streetAddress": cityRegex },
        { "address.landmark": cityRegex },
        { "address.formattedAddress": cityRegex },
        { city: cityRegex },
      ],
    };

    if (startDate && endDate) {
      const basePipeline = [
        {
          $match: {
            isActive: true,
            verificationStatus: "verified",
            ...locationMatch,
            ...(minRating && { rating: { $gte: Number(minRating) } }),
          },
        },

        ...(lat && lng
          ? [
              {
                $match: {
                  location: {
                    $near: {
                      $geometry: {
                        type: "Point",
                        coordinates: [Number(lng), Number(lat)],
                      },
                      $maxDistance: maxDistance
                        ? Number(maxDistance) * 1000
                        : 100000,
                    },
                  },
                },
              },
            ]
          : []),

        {
          $lookup: {
            from: "roomtypes",
            localField: "_id",
            foreignField: "hotelId",
            as: "roomTypes",
          },
        },

        { $unwind: "$roomTypes" },

        {
          $match: {
            "roomTypes.isActive": true,
            ...(adults && {
              "roomTypes.capacity.adults": { $gte: Number(adults) },
            }),
            ...(children && {
              "roomTypes.capacity.children": { $gte: Number(children) },
            }),
            ...(amenityArray && {
              $and: amenityArray.map((amenity: any) => ({
                $or: [
                  { amenities: amenity },
                  { "roomTypes.amenities": amenity },
                ],
              })),
            }),
            ...(minSize || maxSize
              ? {
                  "roomTypes.roomSizeSqm": {
                    ...(minSize && { $gte: Number(minSize) }),
                    ...(maxSize && { $lte: Number(maxSize) }),
                  },
                }
              : {}),
          },
        },

        {
          $lookup: {
            from: "availabilities",
            let: { roomTypeId: "$roomTypes._id" },
            pipeline: [
              {
                $match: {
                  $expr: { $eq: ["$roomTypeId", "$$roomTypeId"] },
                  date: { $gte: startDate, $lt: endDate },
                },
              },
            ],
            as: "availabilityData",
          },
        },

        {
          $addFields: {
            minAvailableRooms: {
              $cond: [
                { $gt: [{ $size: "$availabilityData" }, 0] },
                {
                  $min: {
                    $map: {
                      input: "$availabilityData",
                      as: "a",
                      in: {
                        $subtract: [
                          "$roomTypes.totalRooms",
                          {
                            $add: [
                              { $ifNull: ["$$a.bookedRooms", 0] },
                              { $ifNull: ["$$a.blockedRooms", 0] },
                            ],
                          },
                        ],
                      },
                    },
                  },
                },
                "$roomTypes.totalRooms",
              ],
            },
          },
        },

        { $match: { minAvailableRooms: { $gt: 0 } } },

        {
          $addFields: {
            effectivePrice: {
              $cond: [
                { $gt: ["$roomTypes.discountPrice", 0] },
                "$roomTypes.discountPrice",
                "$roomTypes.basePrice",
              ],
            },
          },
        },

        ...(minPrice || maxPrice
          ? [
              {
                $match: {
                  effectivePrice: {
                    ...(minPrice && { $gte: Number(minPrice) }),
                    ...(maxPrice && { $lte: Number(maxPrice) }),
                  },
                },
              },
            ]
          : []),

        {
          $group: {
            _id: "$_id",
            name: { $first: "$name" },
            city: { $first: { $ifNull: ["$address.city", "$city"] } },
            address: { $first: "$address" },
            location: { $first: "$location" },
            coordinates: { $first: "$coordinates" },
            rating: { $first: "$rating" },
            numReviews: { $first: "$numReviews" },
            isFeatured: { $first: "$isFeatured" },
            description: { $first: "$description" },
            amenities: { $first: "$amenities" },
            images: { $first: "$images" },

            rank: { $first: "$rank" },

            startingPrice: { $min: "$effectivePrice" },
            availableRooms: { $min: "$minAvailableRooms" },
          },
        },

        {
          $addFields: {
            rank: { $ifNull: ["$rank", "C"] },
          },
        },

        {
          $addFields: {
            totalNights: nights,
            totalPrice: { $multiply: ["$startingPrice", nights] },
            thumbnail: { $arrayElemAt: ["$images.url", 0] },
            hotelImages: "$images",
          },
        },

        { $project: { images: 0 } },

        {
          $sort: {
            rank: 1,
            isFeatured: -1,
            rating: -1,
            startingPrice: 1,
          },
        },
      ];

      const allMatched = await Hotel.aggregate(basePipeline as any[]);
      const total = allMatched.length;

      const paginatedPipeline = [
        ...basePipeline,
        { $skip: skip },
        { $limit: limitNum },
      ];

      const hotels = await Hotel.aggregate(paginatedPipeline as any[]);
      const updatedHotels = await attachFavoriteFlag(hotels, userId);

      return { hotels: updatedHotels, total };
    }

    const basePipeline = [
      {
        $match: {
          isActive: true,
          verificationStatus: "verified",
          ...locationMatch,
          ...(minRating && { rating: { $gte: Number(minRating) } }),
        },
      },
      ...(lat && lng
        ? [
            {
              $match: {
                location: {
                  $near: {
                    $geometry: {
                      type: "Point",
                      coordinates: [Number(lng), Number(lat)],
                    },
                    $maxDistance: maxDistance
                      ? Number(maxDistance) * 1000
                      : 100000,
                  },
                },
              },}
            ]
        : []),
      {
        $lookup: {
          from: "roomtypes",
          localField: "_id",
          foreignField: "hotelId",
          as: "roomTypes",
        },
      },
      { $unwind: "$roomTypes" },
      {
        $match: {
          "roomTypes.isActive": true,
          ...(adults && {
            "roomTypes.capacity.adults": { $gte: Number(adults) },
          }),
          ...(children && {
            "roomTypes.capacity.children": { $gte: Number(children) },
          }),
          ...(minSize || maxSize
            ? {
                "roomTypes.roomSizeSqm": {
                  ...(minSize && { $gte: Number(minSize) }),
                  ...(maxSize && { $lte: Number(maxSize) }),
                },
              }
            : {}),
          ...(minPrice || maxPrice
            ? {
                $or: [
                  {
                    "roomTypes.discountPrice": {
                      $gt: 0,
                      ...(minPrice && { $gte: Number(minPrice) }),
                      ...(maxPrice && { $lte: Number(maxPrice) }),
                    },
                  },
                  {
                    "roomTypes.discountPrice": 0,
                    "roomTypes.basePrice": {
                      ...(minPrice && { $gte: Number(minPrice) }),
                      ...(maxPrice && { $lte: Number(maxPrice) }),
                    },
                  },
                ],
              }
            : {}),
          ...(amenityArray && {
            $and: amenityArray.map((amenity: any) => ({
              $or: [
                { amenities: amenity },
                { "roomTypes.amenities": amenity },
              ],
            })),
          }),
        },
      },
      {
        $group: {
          _id: "$_id",
          name: { $first: "$name" },
          city: { $first: { $ifNull: ["$address.city", "$city"] } },
          address: { $first: "$address" },
          location: { $first: "$location" },
          coordinates: { $first: "$coordinates" },
          rating: { $first: "$rating" },
          numReviews: { $first: "$numReviews" },
          isFeatured: { $first: "$isFeatured" },
          description: { $first: "$description" },
          amenities: { $first: "$amenities" },
          images: { $first: "$images" },
          rank: { $first: "$rank" },
          startingPrice: {
            $min: {
              $cond: [
                { $gt: ["$roomTypes.discountPrice", 0] },
                "$roomTypes.discountPrice",
                "$roomTypes.basePrice",
              ],
            },
          },
        },
      },
      {
        $addFields: {
          rank: { $ifNull: ["$rank", "C"] },
          thumbnail: { $arrayElemAt: ["$images.url", 0] },
          hotelImages: "$images",
          availableRooms: null,
          totalNights: 1,
          totalPrice: null,
        },
      },
      { $project: { images: 0 } },
      {
        $sort: {
          rank: 1,
          isFeatured: -1,
          rating: -1,
        },
      },
    ];

    const allMatched = await Hotel.aggregate(basePipeline as any[]);
    const total = allMatched.length;

    const paginatedPipeline = [
      ...basePipeline,
      { $skip: skip },
      { $limit: limitNum },
    ];

    const hotels = await Hotel.aggregate(paginatedPipeline as any[]);
    const updatedHotels = await attachFavoriteFlag(hotels, userId);

    return { hotels: updatedHotels, total };
  } catch (error) {
    throw error;
  }
};

//get all hotels with filters, add rank
// exports.getAllHotels = async (query = {}, userId = null) => {
//   try {
//     const {
//       city,
//       checkIn,
//       checkOut,
//       amenities,
//       adults,
//       children,
//       page = 1,
//       limit = 10,
//     } = query;

//     if (!city) throw new Error("City is required");

//     const skip = (page - 1) * limit;

//     // normalize
//     const normalizeAmenity = (a) => a.toLowerCase().replace(/\s+/g, "_").trim();

//     const amenityArray = amenities
//       ? (Array.isArray(amenities) ? amenities : amenities.split(",")).map(
//           normalizeAmenity,
//         )
//       : null;

//     const buildAmenityRegex = (a) => {
//       const regex = new RegExp(`^${a.replace("_", "[_ ]")}$`, "i");
//       return regex;
//     };

//     const regexArray = amenityArray
//       ? amenityArray.map(buildAmenityRegex)
//       : null;

//     if (regexArray) {
//       const testRoom = await RoomType.findOne({
//         amenities: { $in: regexArray },
//       });

//       const testHotel = await Hotel.findOne({
//         amenities: { $in: regexArray },
//       });
//     }

//     // PIPELINE

//     const pipeline = [
//       {
//         $match: {
//           isActive: true,
//           city: { $regex: city, $options: "i" },
//         },
//       },

//       {
//         $lookup: {
//           from: "roomtypes",
//           localField: "_id",
//           foreignField: "hotelId",
//           as: "roomTypes",
//         },
//       },

//       {
//         $addFields: {
//           roomTypesCount: { $size: "$roomTypes" },
//         },
//       },

//       {
//         $match: {
//           ...(regexArray && {
//             $or: [
//               {
//                 amenities: { $in: regexArray },
//               },
//               {
//                 roomTypes: {
//                   $elemMatch: {
//                     amenities: { $in: regexArray },
//                   },
//                 },
//               },
//             ],
//           }),
//         },
//       },

//       { $unwind: "$roomTypes" },

//       {
//         $match: {
//           "roomTypes.isActive": true,

//           ...(adults && {
//             "roomTypes.capacity.adults": { $gte: Number(adults) },
//           }),

//           ...(children && {
//             "roomTypes.capacity.children": { $gte: Number(children) },
//           }),
//         },
//       },

//       {
//         $group: {
//           _id: "$_id",
//           name: { $first: "$name" },
//           amenities: { $first: "$amenities" },
//           roomTypes: { $push: "$roomTypes" },
//         },
//       },
//     ];

//     const hotels = await Hotel.aggregate(pipeline);

//     return {
//       hotels,
//       total: hotels.length,
//     };
//   } catch (error) {
//     console.error("❌ ERROR:", error);
//     throw error;
//   }
// };

// Known localities / sub-areas mapped to their parent city
const LOCALITY_TO_CITY: Record<string, string> = {
  // Shimla
  sanjauli: "shimla",
  kufri: "shimla",
  mashobra: "shimla",
  "chotta shimla": "shimla",
  shoghi: "shimla",
  "summer hill": "shimla",
  dhalli: "shimla",
  jakhoo: "shimla",
  totu: "shimla",
  boileauganj: "shimla",
  kasumpti: "shimla",
  bhattakufer: "shimla",
  chakrayal: "shimla",
  "new shimla": "shimla",
  "lakkar bazar": "shimla",

  // Manali
  siyal: "manali",
  simsa: "manali",
  vashisht: "manali",
  solang: "manali",
  "solang valley": "manali",
  naggar: "manali",
  prini: "manali",
  aleo: "manali",
  "old manali": "manali",

  // Goa
  "south goa": "goa",
  "north goa": "goa",
  calangute: "goa",
  candolim: "goa",
  baga: "goa",
  anjuna: "goa",
  panaji: "goa",
  panjim: "goa",
  vasco: "goa",
  morjim: "goa",
  arambol: "goa",
  colva: "goa",
  benaulim: "goa",
  vagator: "goa",
  mapusa: "goa",
  margao: "goa",

  // Rishikesh
  tapovan: "rishikesh",
  shivpuri: "rishikesh",
  "laxman jhula": "rishikesh",
  "ram jhula": "rishikesh",

  // Srinagar
  "dal lake": "srinagar",
  "lal chowk": "srinagar",
  dalgate: "srinagar",
  nishat: "srinagar",
  shalimar: "srinagar",
  rajbagh: "srinagar",

  // Bengaluru
  bangalore: "bengaluru",
  whitefield: "bengaluru",
  koramangala: "bengaluru",
  indiranagar: "bengaluru",
  "electronic city": "bengaluru",

  // Mumbai
  "navi mumbai": "mumbai",
  thane: "mumbai",
  andheri: "mumbai",
  bandra: "mumbai",
  juhu: "mumbai",
  colaba: "mumbai",

  // Delhi
  "new delhi": "delhi",
  "delhi ncr": "delhi",
  "south delhi": "delhi",
  dwarka: "delhi",
  rohini: "delhi",
};

const escapeRegex = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const matchesText = (haystack: string, needle: string): boolean => {
  const h = haystack.toLowerCase().trim();
  const n = needle.toLowerCase().trim();
  if (!h || !n) return false;
  if (h === n) return true;

  const regex = new RegExp(`(?:^|[\\s,/-])${escapeRegex(n)}(?:$|[\\s,/-])`, "i");
  if (regex.test(h)) return true;

  const revRegex = new RegExp(`(?:^|[\\s,/-])${escapeRegex(h)}(?:$|[\\s,/-])`, "i");
  if (revRegex.test(n)) return true;

  return false;
};

const matchesSection = (hotel: any, section: any): boolean => {
  const targetCity = (section.city || "").toLowerCase().trim();
  const aliases: string[] = Array.isArray(section.aliases)
    ? section.aliases.map((a: string) => a.toLowerCase().trim())
    : [];

  const locationStrings: string[] = [
    hotel.city,
    hotel.address?.city,
    hotel.address?.areaName,
    hotel.address?.district,
    hotel.address?.formattedAddress,
    hotel.address?.streetAddress,
    hotel.address?.landmark,
  ].filter((s): s is string => typeof s === "string" && s.trim().length > 0);

  for (const locStr of locationStrings) {
    if (matchesText(locStr, targetCity)) return true;

    for (const alias of aliases) {
      if (matchesText(locStr, alias)) return true;
    }

    const tokens = locStr
      .toLowerCase()
      .split(/[,/-]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    for (const token of tokens) {
      if (token === targetCity) return true;
      if (LOCALITY_TO_CITY[token] === targetCity) return true;
      if (aliases.includes(token)) return true;
    }

    for (const [locality, parentCity] of Object.entries(LOCALITY_TO_CITY)) {
      if (parentCity === targetCity) {
        const locRegex = new RegExp(
          `(?:^|[\\s,/-])${escapeRegex(locality)}(?:$|[\\s,/-])`,
          "i",
        );
        if (locRegex.test(locStr)) return true;
      }
    }
  }

  return false;
};

// get home hotels
export const getHomeHotels = async (query: any = {}, userId: any = null) => {
  try {
    const { city } = query;

    // STEP 1: Find all hotel IDs that have at least one active room (similar to tours)
    const hotelsWithActiveRooms = await RoomType.distinct("hotelId", {
      isActive: true,
    });

    if (!hotelsWithActiveRooms || hotelsWithActiveRooms.length === 0) {
      return { hotels: [], sections: [] };
    }

    const filter: any = {
      _id: { $in: hotelsWithActiveRooms },
      isActive: true,
      verificationStatus: "verified",
    };

    if (city && city.trim()) {
      const cityRegex = { $regex: city.trim(), $options: "i" };
      filter.$or = [
        { "address.city": cityRegex },
        { "address.areaName": cityRegex },
        { "address.district": cityRegex },
        { "address.streetAddress": cityRegex },
        { "address.landmark": cityRegex },
        { "address.formattedAddress": cityRegex },
        { city: cityRegex },
      ];
    }

    const hotels = await Hotel.find(filter)
      .select("name city address images rating numReviews isFeatured rank amenities")
      .sort({ isFeatured: -1, rank: 1, rating: -1, createdAt: -1 })
      .lean();

    // Fetch cheapest room price per hotel in a single aggregation
    const hotelIds = hotels.map((h: any) => h._id);
    const priceAgg = await RoomType.aggregate([
      {
        $match: {
          hotelId: { $in: hotelIds },
          isActive: true,
        },
      },
      {
        $group: {
          _id: "$hotelId",
          minPrice: {
            $min: {
              $cond: [
                { $gt: ["$discountPrice", 0] },
                "$discountPrice",
                "$basePrice",
              ],
            },
          },
        },
      },
    ]);

    const priceMap: Record<string, number> = {};
    priceAgg.forEach((p: any) => {
      priceMap[p._id.toString()] = p.minPrice;
    });

    // Real review stats aggregated directly from the Review collection
    const reviewAgg = await Review.aggregate([
      {
        $match: {
          companyType: "hotel",
          companyId: { $in: hotelIds },
        },
      },
      {
        $group: {
          _id: "$companyId",
          averageRating: { $avg: "$rating" },
          totalReviews: { $sum: 1 },
        },
      },
    ]);

    const reviewMap: Record<string, { rating: number; numReviews: number }> = {};
    reviewAgg.forEach((r: any) => {
      reviewMap[r._id.toString()] = {
        rating: Number(r.averageRating.toFixed(1)),
        numReviews: r.totalReviews,
      };
    });

    const formatAmenityName = (amenity: string): string => {
      const map: Record<string, string> = {
        free_wifi: "Free WiFi",
        wifi: "Free WiFi",
        free_parking: "Free Parking",
        parking: "Parking",
        breakfast: "Breakfast",
        mountain_view: "Mountain View",
        room_service: "Room Service",
        bonfire: "Bonfire",
        garden: "Garden",
        restaurant: "Restaurant",
        terrace: "Terrace",
        balcony: "Balcony",
      };
      return (
        map[amenity.toLowerCase()] ||
        amenity
          .replace(/_/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase())
      );
    };

    const formattedHotels = hotels.map((hotel: any) => {
      const realRev = reviewMap[hotel._id.toString()];

      const rating =
        realRev && realRev.numReviews > 0
          ? realRev.rating
          : typeof hotel.rating === "number" && hotel.rating > 0
          ? Number(hotel.rating.toFixed(1))
          : 0;

      const numReviews =
        realRev && realRev.numReviews > 0
          ? realRev.numReviews
          : typeof hotel.numReviews === "number"
          ? hotel.numReviews
          : 0;

      const amenities =
        Array.isArray(hotel.amenities) && hotel.amenities.length > 0
          ? hotel.amenities.slice(0, 3).map(formatAmenityName)
          : [];

      const rawImg = hotel.images?.[0]?.url;
      const image = rawImg ? optimizeCloudinary(rawImg, "f_auto,q_auto,w_600,c_limit") : "/hotels/room1.png";

      const startingPrice = priceMap[hotel._id.toString()] || 0;

      return {
        _id: hotel._id,
        name: hotel.name,
        city: hotel.address?.city || hotel.city,
        country: hotel.address?.country || "India",
        address: hotel.address,
        rating,
        numReviews,
        amenities,
        image,
        startingPrice,
      };
    });

    const updatedHotels = await attachFavoriteFlag(formattedHotels, userId);

    // Calculate active destination sections with matching hotel items directly in backend
    const activeSections = await popularSectionService.getActiveSections("hotel");

    const sectionsWithItems = activeSections
      .map((section: any) => {
        const matchingHotels = updatedHotels.filter((hotel: any) =>
          matchesSection(hotel, section),
        );

        const limit = Number(section.limit) || 12;
        const sliced = matchingHotels.slice(0, limit);

        const items = sliced.map((h: any) => ({
          id: h._id.toString(),
          _id: h._id.toString(),
          title: h.name,
          location: `${h.city}, ${h.country || "India"}`,
          image: h.image,
          href: `/hotels/${h._id.toString()}`,
          price: h.startingPrice ?? null,
          rating: h.rating,
          numReviews: h.numReviews,
          amenities: h.amenities,
          isFavorite: h.isFavorite,
        }));

        return {
          section: {
            _id: section._id.toString(),
            tagline: section.tagline,
            city: section.city,
            aliases: section.aliases || [],
            order: section.order,
            limit: section.limit,
          },
          items,
        };
      })
      .filter((s: any) => s.items.length > 0);

    return {
      hotels: updatedHotels,
      sections: sectionsWithItems,
    };
  } catch (error) {
    throw error;
  }
};

// Get paginated hotel sections for /hotels (Airbnb-style scroll chunking)
export const getHomeHotelSections = async (
  query: any = {},
  userId: any = null,
) => {
  const pageNum = Math.max(1, Number(query.page) || 1);
  const limitNum = Math.min(12, Math.max(1, Number(query.limit) || 4));
  const skip = (pageNum - 1) * limitNum;

  const allActiveSections = await popularSectionService.getActiveSections("hotel");
  const totalSections = allActiveSections.length;
  const sectionSlice = allActiveSections.slice(skip, skip + limitNum);

  if (sectionSlice.length === 0) {
    return {
      sections: [],
      page: pageNum,
      limit: limitNum,
      totalSections,
      hasMore: false,
      nextPage: null,
    };
  }

  const hotelsWithActiveRooms = await RoomType.distinct("hotelId", {
    isActive: true,
  });

  if (!hotelsWithActiveRooms || hotelsWithActiveRooms.length === 0) {
    return {
      sections: [],
      page: pageNum,
      limit: limitNum,
      totalSections,
      hasMore: false,
      nextPage: null,
    };
  }

  // Only match candidate hotel headers for this page's sections; hydrate prices/reviews strictly for matched IDs
  const candidates = await Hotel.find({
    _id: { $in: hotelsWithActiveRooms },
    isActive: true,
    verificationStatus: "verified",
  })
    .select("name city address images rating numReviews isFeatured rank amenities")
    .sort({ isFeatured: -1, rank: 1, rating: -1, createdAt: -1 })
    .lean();

  const matchedBySection = sectionSlice.map((section: any) => {
    const limit = Number(section.limit) || 12;
    const matched = candidates
      .filter((h: any) => matchesSection(h, section))
      .slice(0, limit);
    return { section, matched };
  });

  const uniqueHotelMap = new Map<string, any>();
  matchedBySection.forEach(({ matched }) => {
    matched.forEach((h: any) => uniqueHotelMap.set(h._id.toString(), h));
  });
  const neededHotelIds = Array.from(uniqueHotelMap.values()).map((h) => h._id);

  if (neededHotelIds.length === 0) {
    const hasMore = skip + sectionSlice.length < totalSections;
    return {
      sections: [],
      page: pageNum,
      limit: limitNum,
      totalSections,
      hasMore,
      nextPage: hasMore ? pageNum + 1 : null,
    };
  }

  const [priceAgg, reviewAgg, favorites] = await Promise.all([
    RoomType.aggregate([
      { $match: { hotelId: { $in: neededHotelIds }, isActive: true } },
      {
        $group: {
          _id: "$hotelId",
          minPrice: {
            $min: {
              $cond: [
                { $gt: ["$discountPrice", 0] },
                "$discountPrice",
                "$basePrice",
              ],
            },
          },
        },
      },
    ]),
    Review.aggregate([
      { $match: { companyType: "hotel", companyId: { $in: neededHotelIds } } },
      {
        $group: {
          _id: "$companyId",
          averageRating: { $avg: "$rating" },
          totalReviews: { $sum: 1 },
        },
      },
    ]),
    userId
      ? Favorite.find({
          user: userId,
          itemType: "hotel",
          itemId: { $in: neededHotelIds },
        })
          .select("itemId")
          .lean()
      : Promise.resolve([]),
  ]);

  const priceMap: Record<string, number> = {};
  priceAgg.forEach((p: any) => {
    priceMap[p._id.toString()] = p.minPrice;
  });

  const reviewMap: Record<string, { rating: number; numReviews: number }> = {};
  reviewAgg.forEach((r: any) => {
    reviewMap[r._id.toString()] = {
      rating: Number((r.averageRating || 0).toFixed(1)),
      numReviews: r.totalReviews || 0,
    };
  });

  const favSet = new Set(favorites.map((f: any) => f.itemId.toString()));

  const sections = matchedBySection
    .map(({ section, matched }) => ({
      section: {
        _id: section._id.toString(),
        tagline: section.tagline,
        city: section.city,
        aliases: section.aliases || [],
        order: section.order,
        limit: section.limit,
      },
      items: matched.map((h: any) => {
        const idStr = h._id.toString();
        const rev = reviewMap[idStr];
        const rawImg = h.images?.[0]?.url;
        return {
          id: idStr,
          _id: idStr,
          title: h.name,
          location: `${h.address?.city || h.city || "India"}, ${h.address?.country || "India"}`,
          image: rawImg
            ? optimizeCloudinary(rawImg, "f_auto,q_auto,w_600,c_limit")
            : "/hotels/room1.png",
          href: `/hotels/${idStr}`,
          price: priceMap[idStr] || null,
          rating:
            rev && rev.numReviews > 0
              ? rev.rating
              : typeof h.rating === "number" && h.rating > 0
                ? Number(h.rating.toFixed(1))
                : 0,
          numReviews:
            rev && rev.numReviews > 0
              ? rev.numReviews
              : typeof h.numReviews === "number"
                ? h.numReviews
                : 0,
          amenities: Array.isArray(h.amenities)
            ? h.amenities.slice(0, 3).map((a: string) =>
                a.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
              )
            : [],
          isFavorite: favSet.has(idStr),
          itemType: "hotel",
        };
      }),
    }))
    .filter((s: any) => s.items.length > 0);

  const hasMore = skip + sectionSlice.length < totalSections;

  return {
    sections,
    page: pageNum,
    limit: limitNum,
    totalSections,
    hasMore,
    nextPage: hasMore ? pageNum + 1 : null,
  };
};

// Get a single hotel detail by id
export const getHotelDetails = async (hotelId: any, userId: any = null) => {
  const hotel = await Hotel.findOne({
    _id: hotelId,
    isActive: true,
    verificationStatus: "verified",
  }).lean();

  if (!hotel) throw new Error("Hotel not found");

  const roomTypes = await RoomType.find({
    hotelId,
    isActive: true,
  }).lean();

  let isFavorite = false;

  if (userId) {
    const favorite = await Favorite.findOne({
      user: userId,
      itemType: "hotel",
      itemId: hotel._id,
    }).select("_id");

    isFavorite = !!favorite;
  }

  // Compute real-time availability for today so users see correct room counts
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(todayStart);
  todayEnd.setDate(todayEnd.getDate() + 1);

  const roomTypeIds = roomTypes.map((r) => r._id);

  const [todayAvailability, activeBookingsToday] = await Promise.all([
    Availability.find({
      roomTypeId: { $in: roomTypeIds },
      date: {
        $gte: new Date(todayStart.getTime() - 24 * 3600 * 1000),
        $lte: new Date(todayEnd.getTime() + 24 * 3600 * 1000),
      },
    }).lean(),
    Booking.find({
      hotelId,
      roomTypeId: { $in: roomTypeIds },
      status: { $in: ["confirmed", "checked_in", "staying"] },
      checkIn: { $lt: todayEnd },
      checkOut: { $gt: todayStart },
    }).select("roomTypeId roomsBooked").lean(),
  ]);

  const availabilityMap: Record<string, any> = {};
  for (const doc of todayAvailability) {
    availabilityMap[doc.roomTypeId.toString()] = doc;
  }

  const activeBookingsCountMap: Record<string, number> = {};
  for (const b of activeBookingsToday) {
    const rId = b.roomTypeId.toString();
    activeBookingsCountMap[rId] = (activeBookingsCountMap[rId] || 0) + (b.roomsBooked || 1);
  }

  // Flatten hotel images to just optimized URL strings
  const optimizedHotelImages = (hotel.images || [])
    .map((img: any) => optimizeCloudinary(img?.url, "f_auto,q_auto,w_1200,c_limit"))
    .filter(Boolean);

  return {
    _id: hotel._id,
    name: hotel.name,
    description: (hotel as any).description,
    address: hotel.address,
    city: hotel.city,
    location: hotel.location,
    images: optimizedHotelImages,
    amenities: hotel.amenities,
    rating: hotel.rating,
    numReviews: hotel.numReviews,
    isFavorite,
    roomTypes: roomTypes.map((room: any) => {
      const avail = availabilityMap[room._id.toString()];
      const activeCount = activeBookingsCountMap[room._id.toString()] || 0;
      const booked = activeCount;
      const blocked = avail?.blockedRooms || 0;
      const availableRooms = Math.max(room.totalRooms - booked - blocked, 0);

      // Flatten room images to just optimized URL strings
      const optimizedRoomImages = (room.images || [])
        .map((rImg: any) => {
          const u = typeof rImg === "string" ? rImg : rImg?.url;
          return optimizeCloudinary(u, "f_auto,q_auto,w_800,c_limit");
        })
        .filter(Boolean);

      return {
        _id: room._id,
        name: room.name,
        description: room.description,
        basePrice: room.basePrice,
        discountPrice: room.discountPrice,
        capacity: room.capacity,
        beds: room.beds,
        roomSizeSqm: room.roomSizeSqm,
        viewType: room.viewType,
        amenities: room.amenities,
        images: optimizedRoomImages,
        totalRooms: room.totalRooms,
        displayPrice:
          (room.discountPrice && room.discountPrice > 0) ? room.discountPrice : room.basePrice,
        availableRooms,
      };
    }),
  };
};

// exports.getHotelAvailability = async (
//   hotelId,
//   checkIn,
//   checkOut,
//   adults,
//   children,
// ) => {
//   if (!checkIn || !checkOut) throw new Error("Check-in and check-out required");

//   const startDate = new Date(checkIn);
//   const endDate = new Date(checkOut);

//   startDate.setUTCHours(0, 0, 0, 0);
//   endDate.setUTCHours(0, 0, 0, 0);

//   if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
//     throw new Error("Invalid date format");
//   }

//   if (startDate >= endDate) throw new Error("Invalid date range");

//   const nights = (endDate - startDate) / (1000 * 60 * 60 * 24);

//   const hotel = await Hotel.findOne({
//     _id: hotelId,
//     isActive: true,
//   }).lean();

//   if (!hotel) throw new Error("Hotel not found");

//   const roomTypes = await RoomType.find({
//     hotelId,
//     isActive: true,
//   }).lean();

//   if (!roomTypes.length) {
//     return { roomTypes: [] };
//   }

//   const roomTypeIds = roomTypes.map((r) => r._id);

//   const availabilityDocs = await Availability.find({
//     roomTypeId: { $in: roomTypeIds },
//     date: { $gte: startDate, $lt: endDate },
//   }).lean();

//   // Build lookup map
//   const availabilityMap = new Map();

//   for (const doc of availabilityDocs) {
//     const utcDate = new Date(doc.date);
//     utcDate.setUTCHours(0, 0, 0, 0);

//     const dateStr = utcDate.toISOString().slice(0, 10);

//     const mapKey = `${doc.roomTypeId.toString()}_${dateStr}`;

//     console.log("MAP INSERT:", mapKey);

//     availabilityMap.set(mapKey, doc);
//   }

//   const results = [];

//   for (const room of roomTypes) {
//     if (adults || children) {
//       if (
//         room.capacity.adults < adults ||
//         room.capacity.children < (children || 0)
//       ) {
//         continue;
//       }
//     }

//     let minAvailable = room.totalRooms;
//     let totalPrice = 0;
//     let isAvailable = true;

//     for (let i = 0; i < nights; i++) {
//       const currentDate = new Date(startDate);
//       currentDate.setUTCDate(currentDate.getUTCDate() + i);

//       const dateStr = currentDate.toISOString().slice(0, 10);

//       const key = `${room._id.toString()}_${dateStr}`;

//       const dayDoc = availabilityMap.get(key);

//       const booked = dayDoc?.bookedRooms || 0;
//       const blocked = dayDoc?.blockedRooms || 0;

//       const available = room.totalRooms - booked - blocked;

//       if (available < 1) {
//         isAvailable = false;
//         break;
//       }

//       minAvailable = Math.min(minAvailable, available);

//       const price =
//         dayDoc?.priceOverride ??
//         (room.discountPrice > 0 ? room.discountPrice : room.basePrice);

//       console.log("PRICE USED:", price);

//       totalPrice += price;
//     }

//     if (!isAvailable) {
//       console.log("ROOM NOT AVAILABLE");
//       continue;
//     }

//     results.push({
//       ...room,
//       availableRooms: minAvailable,
//       nights,
//       totalPrice,
//     });
//   }

//   return {
//     roomTypes: results,
//   };
// };
// Update hotel details

export const getHotelAvailability = async (
  hotelId: any,
  checkIn: any,
  checkOut: any,
  adults: any,
  children: any,
) => {
  if (!checkIn || !checkOut) throw new Error("Check-in and check-out required");

  let startYear: number, startMonth: number, startDay: number;
  let endYear: number, endMonth: number, endDay: number;

  if (typeof checkIn === "string" && /^\d{4}-\d{2}-\d{2}/.test(checkIn)) {
    const parts = checkIn.slice(0, 10).split("-").map(Number);
    startYear = parts[0];
    startMonth = parts[1] - 1;
    startDay = parts[2];
  } else {
    const d = new Date(checkIn);
    startYear = d.getFullYear();
    startMonth = d.getMonth();
    startDay = d.getDate();
  }

  if (typeof checkOut === "string" && /^\d{4}-\d{2}-\d{2}/.test(checkOut)) {
    const parts = checkOut.slice(0, 10).split("-").map(Number);
    endYear = parts[0];
    endMonth = parts[1] - 1;
    endDay = parts[2];
  } else {
    const d = new Date(checkOut);
    endYear = d.getFullYear();
    endMonth = d.getMonth();
    endDay = d.getDate();
  }

  const startDate = new Date(Date.UTC(startYear, startMonth, startDay));
  const endDate = new Date(Date.UTC(endYear, endMonth, endDay));

  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
    throw new Error("Invalid date format");
  }

  if (startDate >= endDate) throw new Error("Invalid date range");

  const nights = Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));

  const hotel = await Hotel.findOne({
    _id: hotelId,
    isActive: true,
  }).lean();

  if (!hotel) throw new Error("Hotel not found");

  const roomTypes = await RoomType.find({
    hotelId,
    isActive: true,
  }).lean();

  if (!roomTypes.length) {
    return { roomTypes: [] };
  }

  const taxDoc = await Tax.findOne({ isActive: true }).lean();
  const taxPercentage = taxDoc?.taxPercentage || 0;

  const roomTypeIds = roomTypes.map((r) => r._id);

  // Wide window query for Availability & Bookings to prevent any UTC vs local timezone mismatches
  const queryStartDate = new Date(startDate.getTime() - 24 * 3600 * 1000);
  const queryEndDate = new Date(endDate.getTime() + 24 * 3600 * 1000);

  const [availabilityDocs, activeBookings] = await Promise.all([
    Availability.find({
      roomTypeId: { $in: roomTypeIds },
      date: { $gte: queryStartDate, $lte: queryEndDate },
    }).lean(),
    Booking.find({
      hotelId,
      roomTypeId: { $in: roomTypeIds },
      status: { $in: ["confirmed", "checked_in", "staying"] },
      checkIn: { $lt: queryEndDate },
      checkOut: { $gt: queryStartDate },
    }).select("roomTypeId checkIn checkOut roomsBooked status").lean(),
  ]);

  const availabilityMap = new Map();

  for (const doc of availabilityDocs) {
    const d = new Date(doc.date);
    const utcStr = d.toISOString().slice(0, 10);
    const localStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    availabilityMap.set(`${doc.roomTypeId.toString()}_${utcStr}`, doc);
    availabilityMap.set(`${doc.roomTypeId.toString()}_${localStr}`, doc);
  }

  const results = [];

  for (const room of roomTypes) {
    if (adults || children) {
      if (
        room.capacity.adults < adults ||
        room.capacity.children < (children || 0)
      ) {
        continue;
      }
    }

    let minAvailable = room.totalRooms;
    let totalPrice = 0;

    for (let i = 0; i < nights; i++) {
      const currentNightDate = new Date(startDate.getTime() + i * 86400000);
      const nightDateStr = currentNightDate.toISOString().slice(0, 10);
      const nextNightDate = new Date(currentNightDate.getTime() + 86400000);

      // Count active bookings for this room type on this specific night
      let activeBookedCount = 0;
      for (const b of activeBookings) {
        if (b.roomTypeId.toString() !== room._id.toString()) continue;

        const bIn = new Date(b.checkIn);
        const bOut = new Date(b.checkOut);

        const inUtcStr = bIn.toISOString().slice(0, 10);
        const outUtcStr = bOut.toISOString().slice(0, 10);
        const inLocalStr = `${bIn.getFullYear()}-${String(bIn.getMonth() + 1).padStart(2, "0")}-${String(bIn.getDate()).padStart(2, "0")}`;
        const outLocalStr = `${bOut.getFullYear()}-${String(bOut.getMonth() + 1).padStart(2, "0")}-${String(bOut.getDate()).padStart(2, "0")}`;

        const overlapsUtc = inUtcStr <= nightDateStr && outUtcStr > nightDateStr;
        const overlapsLocal = inLocalStr <= nightDateStr && outLocalStr > nightDateStr;
        const overlapsTime = bIn.getTime() < nextNightDate.getTime() && bOut.getTime() > currentNightDate.getTime();

        if (overlapsUtc || overlapsLocal || overlapsTime) {
          activeBookedCount += (b.roomsBooked || 1);
        }
      }

      const key = `${room._id.toString()}_${nightDateStr}`;
      const dayDoc = availabilityMap.get(key);

      const booked = activeBookedCount;
      const blocked = dayDoc?.blockedRooms || 0;

      const available = Math.max(room.totalRooms - booked - blocked, 0);

      minAvailable = Math.min(minAvailable, available);

      const price =
        dayDoc?.priceOverride ??
        ((room.discountPrice && room.discountPrice > 0) ? room.discountPrice : room.basePrice);

      totalPrice += price;
    }

    // TAX CALCULATION
    const totalTax = Number(((totalPrice * taxPercentage) / 100).toFixed(2));
    const totalPriceWithTax = Number((totalPrice + totalTax).toFixed(2));

    results.push({
      _id: room._id,
      name: room.name,
      description: room.description,
      basePrice: room.basePrice,
      discountPrice: room.discountPrice,
      capacity: room.capacity,
      beds: room.beds,
      roomSizeSqm: room.roomSizeSqm,
      viewType: room.viewType,
      amenities: room.amenities,
      images: (room.images || [])
        .map((rImg: any) => {
          const u = typeof rImg === "string" ? rImg : rImg?.url;
          return optimizeCloudinary(u, "f_auto,q_auto,w_800,c_limit");
        })
        .filter(Boolean),
      totalRooms: room.totalRooms,
      displayPrice:
        (room.discountPrice && room.discountPrice > 0) ? room.discountPrice : room.basePrice,
      availableRooms: minAvailable,
      nights,
      totalPrice,
      taxPercentage,
      totalTax,
      totalPriceWithTax,
    });
  }

  return {
    roomTypes: results,
  };
};

export const updateHotel = async (hotelId: any, vendorId: any, updateData: any) => {
  try {
    const existingHotel = await Hotel.findOne({
      _id: hotelId,
      vendorId,
    });

    if (!existingHotel) throw new Error("Hotel not found or unauthorized");

    if (updateData.images && Array.isArray(updateData.images)) {
      if (existingHotel.images && existingHotel.images.length > 0) {
        const remainingPublicIds = new Set(
          updateData.images.map((img: any) => img?.public_id).filter(Boolean)
        );
        for (const img of existingHotel.images) {
          if (img?.public_id && !remainingPublicIds.has(img.public_id)) {
            try {
              await cloudinary.uploader.destroy(img.public_id, {
                resource_type: (img as any).resource_type || "image",
              });
            } catch (destroyErr) {
              logger.warn("Could not delete removed hotel image", destroyErr);
            }
          }
        }
      }
    }

    const updatedHotel = await Hotel.findOneAndUpdate(
      { _id: hotelId, vendorId },
      updateData,
      { new: true, runValidators: true },
    );

    return updatedHotel;
  } catch (error) {
    logger.error("Service Error: updateHotel", error);
    throw error;
  }
};

// Find hotels near a specific location (Geospatial Search using MongoDB 2dsphere S2/R-Tree index)
export const findNearbyHotels = async (
  lng: number,
  lat: number,
  radiusMeters: number = 2000,
  limit: number = 20,
  userId: any = null,
) => {
  try {
    const validRadius = Math.min(Math.max(Number(radiusMeters) || 2000, 50), 50000);
    const validLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);

    // MongoDB Geospatial Aggregation using 2dsphere index and $geoNear
    let hotels: any[] = [];
    try {
      hotels = await Hotel.aggregate([
        {
          $geoNear: {
            near: {
              type: "Point",
              coordinates: [lng, lat],
            },
            key: "location",
            distanceField: "distance",
            maxDistance: validRadius,
            spherical: true,
            query: { isActive: true },
          },
        },
        { $limit: validLimit },
      ]);
    } catch (geoNearErr) {
      // Fallback to native $near find query if $geoNear aggregation encounters pipeline restriction
      hotels = await Hotel.find({
        isActive: true,
        location: {
          $near: {
            $geometry: { type: "Point", coordinates: [lng, lat] },
            $maxDistance: validRadius,
          },
        },
      })
        .limit(validLimit)
        .lean();
    }

    if (!hotels || hotels.length === 0) {
      return [];
    }

    const hotelIds = hotels.map((h: any) => h._id);

    // 1. Fetch Room Prices
    const priceAgg = await RoomType.aggregate([
      {
        $match: {
          hotelId: { $in: hotelIds },
          isActive: true,
        },
      },
      {
        $group: {
          _id: "$hotelId",
          minPrice: {
            $min: {
              $cond: [
                { $gt: ["$discountPrice", 0] },
                "$discountPrice",
                "$basePrice",
              ],
            },
          },
        },
      },
    ]);

    const priceMap: Record<string, number> = {};
    priceAgg.forEach((p: any) => {
      priceMap[p._id.toString()] = p.minPrice;
    });

    // 2. Fetch Review Stats
    const reviewAgg = await Review.aggregate([
      {
        $match: {
          companyType: "hotel",
          companyId: { $in: hotelIds },
        },
      },
      {
        $group: {
          _id: "$companyId",
          averageRating: { $avg: "$rating" },
          totalReviews: { $sum: 1 },
        },
      },
    ]);

    const reviewMap: Record<string, { rating: number; numReviews: number }> = {};
    reviewAgg.forEach((r: any) => {
      reviewMap[r._id.toString()] = {
        rating: Number(r.averageRating.toFixed(1)),
        numReviews: r.totalReviews,
      };
    });

    // 3. Format and enrich hotels with distances
    const formattedHotels = hotels.map((hotel: any) => {
      const realRev = reviewMap[hotel._id.toString()];
      const rating =
        realRev && realRev.numReviews > 0
          ? realRev.rating
          : typeof hotel.rating === "number" && hotel.rating > 0
          ? Number(hotel.rating.toFixed(1))
          : 0;

      const numReviews =
        realRev && realRev.numReviews > 0
          ? realRev.numReviews
          : typeof hotel.numReviews === "number"
          ? hotel.numReviews
          : 0;

      const rawImg = hotel.images?.[0]?.url;
      const image = rawImg || "/hotels/room1.png";
      const startingPrice = priceMap[hotel._id.toString()] || 0;

      // Distance calculation in meters (from $geoNear or fallback haversine)
      let distanceMeters: number | null = null;
      if (typeof hotel.distance === "number") {
        distanceMeters = Math.round(hotel.distance);
      } else if (hotel.location?.coordinates?.length >= 2) {
        // Haversine fallback if $near was used instead of $geoNear
        const hLng = hotel.location.coordinates[0];
        const hLat = hotel.location.coordinates[1];
        const R = 6371e3; // metres
        const φ1 = (lat * Math.PI) / 180;
        const φ2 = (hLat * Math.PI) / 180;
        const Δφ = ((hLat - lat) * Math.PI) / 180;
        const Δλ = ((hLng - lng) * Math.PI) / 180;
        const a =
          Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
          Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        distanceMeters = Math.round(R * c);
      }

      return {
        _id: hotel._id,
        name: hotel.name,
        city: hotel.address?.city || hotel.city,
        address: hotel.address || hotel.formattedAddress || "",
        location: hotel.location,
        coordinates: hotel.location?.coordinates || null,
        rating,
        numReviews,
        amenities: hotel.amenities || [],
        image,
        images: hotel.images?.map((i: any) => i.url).filter(Boolean) || [image],
        rank: hotel?.rank || "C",
        isFeatured: hotel.isFeatured || false,
        startingPrice,
        price: startingPrice,
        distance: distanceMeters,
      };
    });

    const updatedHotels = await attachFavoriteFlag(formattedHotels, userId);
    return updatedHotels;
  } catch (error) {
    logger.error("Service Error: findNearbyHotels", error);
    throw error;
  }
};

export const getSuggestions = async (query: any) => {
  if (!query || query.trim().length < 2) {
    return [];
  }

  const cleanQuery = query.trim();
  const reg = { $regex: cleanQuery, $options: "i" };

  const results = await Hotel.find(
    {
      isActive: true,
      verificationStatus: "verified",
      $or: [
        { name: reg },
        { "address.city": reg },
        { "address.areaName": reg },
        { "address.district": reg },
        { "address.streetAddress": reg },
        { "address.landmark": reg },
        { "address.formattedAddress": reg },
        { "address.state": reg },
        { city: reg },
      ],
    },
    {
      name: 1,
      city: 1,
      address: 1,
    },
  )
    .limit(30)
    .lean();

  // Build unique location suggestions without counting hotels
  const locationMap = new Map();

  for (const hotel of results) {
    const city = hotel.address?.city || hotel.city || "";
    const area = hotel.address?.areaName || "";
    const district = hotel.address?.district || "";
    const state = hotel.address?.state || "";
    const landmark = hotel.address?.landmark || "";

    // Add city suggestion
    if (city) {
      const key = `city:${city.toLowerCase()}`;
      if (!locationMap.has(key)) {
        locationMap.set(key, {
          type: "city",
          value: city,
          label: [city, state].filter(Boolean).join(", "),
          state,
        });
      }
    }

    // Add area/town suggestion (only if it matched the query)
    if (area && reg.$regex && new RegExp(cleanQuery, "i").test(area)) {
      const key = `town:${area.toLowerCase()}`;
      if (!locationMap.has(key)) {
        locationMap.set(key, {
          type: "town",
          value: area,
          label: [area, city, state].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", "),
          city,
          state,
        });
      }
    }

    // Add district suggestion (only if it matched the query)
    if (district && new RegExp(cleanQuery, "i").test(district)) {
      const key = `district:${district.toLowerCase()}`;
      if (!locationMap.has(key)) {
        locationMap.set(key, {
          type: "district",
          value: district,
          label: [district, state].filter(Boolean).join(", "),
          state,
        });
      }
    }

    // Add landmark suggestion (only if it matched the query)
    if (landmark && new RegExp(cleanQuery, "i").test(landmark)) {
      const key = `landmark:${landmark.toLowerCase()}`;
      if (!locationMap.has(key)) {
        locationMap.set(key, {
          type: "landmark",
          value: landmark,
          label: [landmark, city, state].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", "),
          city,
          state,
        });
      }
    }
  }

  // Sort: exact prefix matches first, then alphabetically
  const locationSuggestions = [...locationMap.values()]
    .sort((a, b) => {
      const aStarts = a.value.toLowerCase().startsWith(cleanQuery.toLowerCase()) ? 0 : 1;
      const bStarts = b.value.toLowerCase().startsWith(cleanQuery.toLowerCase()) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return a.value.localeCompare(b.value);
    })
    .slice(0, 6);

  // Hotel name suggestions
  const hotelSuggestions = results
    .filter((h) => new RegExp(cleanQuery, "i").test(h.name))
    .slice(0, 3)
    .map((hotel) => ({
      type: "hotel",
      id: hotel._id,
      value: hotel.name,
      label: hotel.address?.city || hotel.city || "",
      city: hotel.address?.city || hotel.city,
    }));

  return [...locationSuggestions, ...hotelSuggestions];
};

export const searchHotels = async (query: any = {}, userId: any = null) => {
  const {
    destination,
    checkIn,
    checkOut,
    adults = 1,
    children = 0,
    page = 1,
    limit = 10,
  }: any = query;

  if (!destination) {
    throw new Error("Destination (city) is required");
  }

  const skip = (Number(page) - 1) * Number(limit);

  let startDate: any = null;
  let endDate: any = null;
  let nights = 1;

  if (checkIn && checkOut) {
    startDate = new Date(checkIn);
    endDate = new Date(checkOut);

    startDate.setUTCHours(0, 0, 0, 0);
    endDate.setUTCHours(0, 0, 0, 0);

    nights = Math.max(
      1,
      Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)),
    );
  }

  const pipeline = [
    //HOTEL FILTER
    {
      $match: {
        isActive: true,
        verificationStatus: "verified",
        $or: [
          { "address.city": { $regex: destination.trim(), $options: "i" } },
          { "address.areaName": { $regex: destination.trim(), $options: "i" } },
          { "address.district": { $regex: destination.trim(), $options: "i" } },
          { "address.streetAddress": { $regex: destination.trim(), $options: "i" } },
          { "address.landmark": { $regex: destination.trim(), $options: "i" } },
          { "address.formattedAddress": { $regex: destination.trim(), $options: "i" } },
          { city: { $regex: destination.trim(), $options: "i" } },
        ],
      },
    },

    //ROOM TYPES
    {
      $lookup: {
        from: "roomtypes",
        localField: "_id",
        foreignField: "hotelId",
        as: "roomTypes",
      },
    },

    { $unwind: "$roomTypes" },

    {
      $match: {
        "roomTypes.capacity.adults": { $gte: Number(adults) },
        "roomTypes.capacity.children": { $gte: Number(children) },
        "roomTypes.isActive": true,
      },
    },

    //AVAILABILITY (ONLY IF DATES PROVIDED)
    ...(startDate && endDate
      ? [
          {
            $lookup: {
              from: "availabilities",
              let: { roomTypeId: "$roomTypes._id" },
              pipeline: [
                {
                  $match: {
                    $expr: { $eq: ["$roomTypeId", "$$roomTypeId"] },
                    date: { $gte: startDate, $lt: endDate },
                  },
                },
              ],
              as: "availabilityData",
            },
          },

          {
            $addFields: {
              minAvailableRooms: {
                $cond: [
                  { $gt: [{ $size: "$availabilityData" }, 0] },
                  {
                    $min: {
                      $map: {
                        input: "$availabilityData",
                        as: "a",
                        in: {
                          $subtract: [
                            "$roomTypes.totalRooms",
                            {
                              $add: [
                                { $ifNull: ["$$a.bookedRooms", 0] },
                                { $ifNull: ["$$a.blockedRooms", 0] },
                              ],
                            },
                          ],
                        },
                      },
                    },
                  },
                  "$roomTypes.totalRooms",
                ],
              },
            },
          },

          {
            $match: {
              minAvailableRooms: { $gt: 0 },
            },
          },
        ]
      : [
          //NO DATE → assume available
          {
            $addFields: {
              minAvailableRooms: "$roomTypes.totalRooms",
            },
          },
        ]),

    // PRICE
    {
      $addFields: {
        effectivePrice: {
          $cond: [
            { $gt: ["$roomTypes.discountPrice", 0] },
            "$roomTypes.discountPrice",
            "$roomTypes.basePrice",
          ],
        },
      },
    },

    //GROUP
    {
      $group: {
        _id: "$_id",
        name: { $first: "$name" },
        city: { $first: { $ifNull: ["$address.city", "$city"] } },
        address: { $first: "$address" },
        rating: { $first: "$rating" },
        numReviews: { $first: "$numReviews" },
        isFeatured: { $first: "$isFeatured" },
        images: { $first: "$images" },
        startingPrice: { $min: "$effectivePrice" },
        availableRooms: { $min: "$minAvailableRooms" },
      },
    },

    {
      $addFields: {
        totalNights: nights,
        totalPrice: { $multiply: ["$startingPrice", nights] },
        thumbnail: { $arrayElemAt: ["$images.url", 0] },
        hotelImages: "$images",
      },
    },

    {
      $project: {
        images: 0,
      },
    },

    { $sort: { isFeatured: -1, rating: -1 } },
    { $skip: skip },
    { $limit: Number(limit) },
  ];

  const hotels = await Hotel.aggregate(pipeline as any[]);
  const updatedHotels = await attachFavoriteFlag(hotels, userId);

  return updatedHotels;
};

// Get ranked hotels for banner slideshows (paginated)
export const getRankedHotels = async (rank: any, page: any = 1, limit: any = 10) => {
  try {
    if (!rank || !["A", "B", "C"].includes(rank)) {
      return { items: [], total: 0, page: 1, limit: 10, hasMore: false };
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.max(1, Number(limit) || 10);
    const skip = (pageNum - 1) * limitNum;

    const filter: any = {
      rank,
      isActive: true,
      verificationStatus: "verified",
    };

    const total = await Hotel.countDocuments(filter);

    if (total === 0) {
      return { items: [], total: 0, page: pageNum, limit: limitNum, hasMore: false };
    }

    const hotels = await Hotel.find(filter)
      .select("name city address images advertisementImage rating numReviews isFeatured description")
      .sort({ isFeatured: -1, rating: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    const items = hotels.map((hotel: any) => {
      const rawUrl = hotel.advertisementImage?.url || hotel.images?.[0]?.url || null;
      return {
        _id: hotel._id,
        name: hotel.name,
        city: hotel.address?.city || hotel.city,
        rating: hotel.rating,
        numReviews: hotel.numReviews,
        description: hotel.description,
        image: rawUrl ? optimizeCloudinary(rawUrl, "f_auto,q_auto,w_1400,c_limit") : null,
      };
    });

    return {
      items,
      total,
      page: pageNum,
      limit: limitNum,
      hasMore: skip + limitNum < total,
    };
  } catch (error) {
    logger.error("Service Error: getRankedHotels", error);
    throw error;
  }
};

export class HotelService {
  async createHotel(vendor: any, hotelData: any) {
    return createHotel(vendor, hotelData);
  }

  async getAllHotels(query: any = {}, userId: any = null) {
    return getAllHotels(query, userId);
  }

  async getHomeHotels(query: any = {}, userId: any = null) {
    return getHomeHotels(query, userId);
  }

  async getHomeHotelSections(query: any = {}, userId: any = null) {
    return getHomeHotelSections(query, userId);
  }

  async getHotelDetails(hotelId: any, userId: any = null) {
    return getHotelDetails(hotelId, userId);
  }

  async getHotelAvailability(hotelId: any, checkIn: any, checkOut: any, adults: any, children: any) {
    return getHotelAvailability(hotelId, checkIn, checkOut, adults, children);
  }

  async updateHotel(hotelId: any, vendorId: any, updateData: any) {
    return updateHotel(hotelId, vendorId, updateData);
  }

  async findNearbyHotels(
    lng: any,
    lat: any,
    maxDistance: any = 2000,
    limit: any = 20,
    userId: any = null,
  ) {
    return findNearbyHotels(lng, lat, maxDistance, limit, userId);
  }

  async getSuggestions(query: any) {
    return getSuggestions(query);
  }

  async searchHotels(query: any = {}, userId: any = null) {
    return searchHotels(query, userId);
  }

  async getRankedHotels(rank: any, page: any = 1, limit: any = 10) {
    return getRankedHotels(rank, page, limit);
  }
}

export const hotelService = new HotelService();

export default hotelService;


