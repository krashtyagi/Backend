import mongoose from "mongoose";
import Hotel from "../hotels/hotel.model.js";
import RoomType from "../rooms/roomType.model.js";
import Review from "../reviews/review.model.js";
import Favorite from "../favorites/favorite.model.js";
import TourCompany from "../tour/company/tour.model.js";
import TourService from "../tour/service/tourService.model.js";
import HomeDestination, { IHomeDestination } from "./homeDestination.model.js";
import HomeSection, {
  IHomeSection,
  HomeSectionType,
  HomeEntityScope,
} from "./homeSection.model.js";

const optimizeCloudinary = (url: string, transform = "f_auto,q_auto,w_700,c_limit") => {
  if (
    !url ||
    typeof url !== "string" ||
    !url.includes("res.cloudinary.com") ||
    (!url.includes("/image/upload/") && !url.includes("/upload/"))
  ) {
    return url;
  }
  const marker = url.includes("/image/upload/") ? "/image/upload/" : "/upload/";
  if (url.includes(`${marker}${transform}/`)) return url;
  return url.replace(marker, `${marker}${transform}/`);
};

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
    amenity.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
};

export const DEFAULT_HOME_DESTINATIONS = [
  {
    name: "Delhi",
    cityQuery: "delhi",
    state: "Delhi NCR",
    tagline: "Heritage stays & urban escapes",
    imageUrl:
      "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=900&q=80",
    order: 0,
  },
  {
    name: "Goa",
    cityQuery: "goa",
    state: "Goa",
    tagline: "Beachfront resorts & coastal villas",
    imageUrl:
      "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=900&q=80",
    order: 1,
  },
  {
    name: "Manali",
    cityQuery: "manali",
    state: "Himachal Pradesh",
    tagline: "Snowy peaks & alpine retreats",
    imageUrl:
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80",
    order: 2,
  },
  {
    name: "Shimla",
    cityQuery: "shimla",
    state: "Himachal Pradesh",
    tagline: "Pine ridges & colonial charm",
    imageUrl:
      "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=900&q=80",
    order: 3,
  },
  {
    name: "Rishikesh",
    cityQuery: "rishikesh",
    state: "Uttarakhand",
    tagline: "Riverside stays & adventure hubs",
    imageUrl:
      "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80",
    order: 4,
  },
  {
    name: "Udaipur",
    cityQuery: "udaipur",
    state: "Rajasthan",
    tagline: "Lakeside havelis & palace views",
    imageUrl:
      "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    order: 5,
  },
  {
    name: "Jaipur",
    cityQuery: "jaipur",
    state: "Rajasthan",
    tagline: "Royal forts & boutique stays",
    imageUrl:
      "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    order: 6,
  },
  {
    name: "Srinagar",
    cityQuery: "srinagar",
    state: "Jammu & Kashmir",
    tagline: "Alpine lakes & mountain calm",
    imageUrl:
      "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=900&q=80",
    order: 7,
  },
  {
    name: "Kochi",
    cityQuery: "kochi",
    state: "Kerala",
    tagline: "Serene backwaters & coastal stays",
    imageUrl:
      "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=900&q=80",
    order: 8,
  },
  {
    name: "Leh",
    cityQuery: "leh",
    state: "Ladakh",
    tagline: "High-altitude passes & adventure",
    imageUrl:
      "https://images.unsplash.com/photo-1486870591958-9b9d0d1dda99?auto=format&fit=crop&w=900&q=80",
    order: 9,
  },
];

export const DEFAULT_HOME_SECTIONS: Array<{
  key: string;
  title: string;
  subtitle: string;
  sectionType: HomeSectionType;
  entityScope: HomeEntityScope;
  limit: number;
  maxPrice: number | null;
  daysWindow: number | null;
  bannerAfter: "A" | "B" | "C" | null;
  order: number;
}> = [
  {
    key: "popular-destinations",
    title: "Popular Destinations",
    subtitle: "Explore top cities across India and find verified stays instantly",
    sectionType: "destinations",
    entityScope: "destination",
    limit: 12,
    maxPrice: null,
    daysWindow: null,
    bannerAfter: "A",
    order: 0,
  },
  {
    key: "best-for-trips",
    title: "Best for Trips",
    subtitle: "Handpicked hotels and tour operators curated by the Trivllo team",
    sectionType: "curated",
    entityScope: "mixed",
    limit: 12,
    maxPrice: null,
    daysWindow: null,
    bannerAfter: null,
    order: 1,
  },
  {
    key: "budget-friendly",
    title: "Budget Friendly Stays",
    subtitle: "Verified stays offering the best lowest nightly rates across India",
    sectionType: "budget_friendly",
    entityScope: "hotel",
    limit: 12,
    maxPrice: null,
    daysWindow: null,
    bannerAfter: "B",
    order: 2,
  },
  {
    key: "new-on-platform",
    title: "New on Trivllo",
    subtitle: "Recently joined verified properties now open for booking",
    sectionType: "new_on_platform",
    entityScope: "hotel",
    limit: 12,
    maxPrice: null,
    daysWindow: null,
    bannerAfter: null,
    order: 3,
  },
  {
    key: "unique-stays",
    title: "Unique Stays & Top-Rated Experiences",
    subtitle: "Standout boutique properties and highest-rated travel experiences",
    sectionType: "curated",
    entityScope: "mixed",
    limit: 12,
    maxPrice: null,
    daysWindow: null,
    bannerAfter: "C",
    order: 4,
  },
];

export interface FeedCardItem {
  id: string;
  _id: string;
  title: string;
  location: string;
  image: string;
  href: string;
  price: number | null;
  rating?: number;
  numReviews?: number;
  amenities?: string[];
  isFavorite?: boolean;
  itemType: "hotel" | "tour" | "destination";
  badgeLabel?: string;
  subtitle?: string;
}

function slugifyKey(raw: string): string {
  return (
    raw
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || `section-${Date.now()}`
  );
}

class HomeDiscoveryService {
  async seedDestinationsIfEmpty() {
    const count = await HomeDestination.countDocuments();
    if (count === 0) {
      await HomeDestination.insertMany(
        DEFAULT_HOME_DESTINATIONS.map((d) => ({ ...d, isActive: true }))
      );
    }
  }

  async seedSectionsIfEmpty() {
    const count = await HomeSection.countDocuments();
    if (count === 0) {
      await HomeSection.insertMany(
        DEFAULT_HOME_SECTIONS.map((s) => ({ ...s, items: [], isActive: true }))
      );
    }
  }

  private async hydrateHotels(
    hotels: any[],
    userId: any,
    priceMap: Record<string, number>,
    badgeLabel?: string
  ): Promise<FeedCardItem[]> {
    if (hotels.length === 0) return [];
    const hotelIds = hotels.map((h) => h._id);

    const [reviewAgg, favorites] = await Promise.all([
      Review.aggregate([
        { $match: { companyType: "hotel", companyId: { $in: hotelIds } } },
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
            itemId: { $in: hotelIds },
          })
            .select("itemId")
            .lean()
        : Promise.resolve([]),
    ]);

    const reviewMap: Record<string, { rating: number; numReviews: number }> = {};
    reviewAgg.forEach((r: any) => {
      reviewMap[r._id.toString()] = {
        rating: Number((r.averageRating || 0).toFixed(1)),
        numReviews: r.totalReviews || 0,
      };
    });

    const favSet = new Set(favorites.map((f: any) => f.itemId.toString()));

    return hotels.map((h: any) => {
      const idStr = h._id.toString();
      const realRev = reviewMap[idStr];
      const rating =
        realRev && realRev.numReviews > 0
          ? realRev.rating
          : typeof h.rating === "number" && h.rating > 0
            ? Number(h.rating.toFixed(1))
            : 0;
      const numReviews =
        realRev && realRev.numReviews > 0
          ? realRev.numReviews
          : typeof h.numReviews === "number"
            ? h.numReviews
            : 0;
      const city = h.address?.city || h.city || "India";
      const country = h.address?.country || "India";
      const rawImg = h.images?.[0]?.url;

      return {
        id: idStr,
        _id: idStr,
        title: h.name,
        location: `${city}, ${country}`,
        image: rawImg
          ? optimizeCloudinary(rawImg, "f_auto,q_auto,w_600,c_limit")
          : "/hotels/room1.png",
        href: `/hotels/${idStr}`,
        price: priceMap[idStr] > 0 ? priceMap[idStr] : null,
        rating,
        numReviews,
        amenities: Array.isArray(h.amenities)
          ? h.amenities.slice(0, 3).map(formatAmenityName)
          : [],
        isFavorite: favSet.has(idStr),
        itemType: "hotel",
        ...(badgeLabel ? { badgeLabel } : {}),
      };
    });
  }

  private async getHotelPriceMap(hotelIds: mongoose.Types.ObjectId[]) {
    if (hotelIds.length === 0) return {};
    const priceAgg = await RoomType.aggregate([
      { $match: { hotelId: { $in: hotelIds }, isActive: true } },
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
    const map: Record<string, number> = {};
    priceAgg.forEach((p: any) => {
      map[p._id.toString()] = p.minPrice;
    });
    return map;
  }

  private async hydrateTours(
    companies: any[],
    userId: any,
    badgeLabel?: string
  ): Promise<FeedCardItem[]> {
    if (companies.length === 0) return [];
    const companyIds = companies.map((c) => c._id);

    const [priceAgg, reviewAgg, favorites] = await Promise.all([
      TourService.aggregate([
        { $match: { tour: { $in: companyIds }, isActive: true } },
        {
          $group: {
            _id: "$tour",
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
        { $match: { companyType: "tour", companyId: { $in: companyIds } } },
        {
          $group: {
            _id: "$companyId",
            averageRating: { $avg: "$rating" },
            reviewCount: { $sum: 1 },
          },
        },
      ]),
      userId
        ? Favorite.find({
            user: userId,
            itemType: "tour",
            itemId: { $in: companyIds },
          })
            .select("itemId")
            .lean()
        : Promise.resolve([]),
    ]);

    const priceMap: Record<string, number> = {};
    priceAgg.forEach((p: any) => {
      priceMap[p._id.toString()] = p.minPrice;
    });

    const reviewMap: Record<string, { rating: number; count: number }> = {};
    reviewAgg.forEach((r: any) => {
      reviewMap[r._id.toString()] = {
        rating: Number((r.averageRating || 0).toFixed(1)),
        count: r.reviewCount || 0,
      };
    });

    const favSet = new Set(favorites.map((f: any) => f.itemId.toString()));

    return companies.map((c: any) => {
      const idStr = c._id.toString();
      const rawImg =
        c.images?.[0]?.url ||
        (typeof c.images?.[0] === "string" ? c.images[0] : null) ||
        "/tours/tour-image.png";
      const realRev = reviewMap[idStr];
      const city = c.location?.city || c.address?.city || "India";

      return {
        id: idStr,
        _id: idStr,
        title: c.name,
        location: `${city}, India`,
        image: optimizeCloudinary(rawImg, "f_auto,q_auto,w_700,c_limit"),
        href: `/tours/${idStr}`,
        price: priceMap[idStr] > 0 ? priceMap[idStr] : null,
        rating: realRev
          ? realRev.rating
          : c.rating?.average
            ? Number(c.rating.average.toFixed(1))
            : 0,
        numReviews: realRev ? realRev.count : c.rating?.count || 0,
        amenities: Array.isArray(c.features)
          ? c.features.slice(0, 3).map(formatAmenityName)
          : ["Guided Tour"],
        isFavorite: favSet.has(idStr),
        itemType: "tour",
        badgeLabel: badgeLabel || "Tour",
      };
    });
  }

  private async resolveSectionItems(
    section: any,
    userId: any
  ): Promise<FeedCardItem[]> {
    const limit = Math.min(30, Math.max(1, Number(section.limit) || 12));

    // 1. Admin-managed Destination Cards
    if (section.sectionType === "destinations") {
      await this.seedDestinationsIfEmpty();
      const destinations = await HomeDestination.find({ isActive: true })
        .sort({ order: 1, createdAt: 1 })
        .limit(limit)
        .lean();

      return destinations.map((d: any) => {
        const query = (d.cityQuery || d.name || "").trim().toLowerCase();
        const href =
          d.linkOverride && d.linkOverride.trim()
            ? d.linkOverride.trim()
            : `/hotels/find?city=${encodeURIComponent(query)}`;
        return {
          id: d._id.toString(),
          _id: d._id.toString(),
          title: d.name,
          location: d.state || "India",
          subtitle: d.tagline || `Explore verified stays in ${d.name}`,
          image: d.imageUrl,
          href,
          price: null,
          itemType: "destination" as const,
        };
      });
    }

    // 2. Budget Friendly (auto-computed lowest active room price)
    if (section.sectionType === "budget_friendly") {
      const activeRoomMatch: any = { isActive: true };
      const pricePipeline: any[] = [
        { $match: activeRoomMatch },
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
        { $match: { minPrice: { $gt: 0 } } },
      ];

      if (typeof section.maxPrice === "number" && section.maxPrice > 0) {
        pricePipeline.push({
          $match: { minPrice: { $lte: section.maxPrice } },
        });
      }

      pricePipeline.push(
        {
          $lookup: {
            from: Hotel.collection.name,
            localField: "_id",
            foreignField: "_id",
            as: "hotel",
          },
        },
        { $unwind: "$hotel" },
        {
          $match: {
            "hotel.isActive": true,
            "hotel.verificationStatus": "verified",
          },
        },
        { $sort: { minPrice: 1, "hotel.rating": -1 } },
        { $limit: limit }
      );

      const agg = await RoomType.aggregate(pricePipeline);
      const priceMap: Record<string, number> = {};
      const hotels = agg.map((row: any) => {
        priceMap[row.hotel._id.toString()] = row.minPrice;
        return row.hotel;
      });

      return this.hydrateHotels(hotels, userId, priceMap, "Budget Pick");
    }

    // 3. New on Platform (recently joined verified properties)
    if (section.sectionType === "new_on_platform") {
      const hotelsWithRooms = await RoomType.distinct("hotelId", {
        isActive: true,
      });
      if (hotelsWithRooms.length === 0) return [];

      const filter: any = {
        _id: { $in: hotelsWithRooms },
        isActive: true,
        verificationStatus: "verified",
      };

      if (typeof section.daysWindow === "number" && section.daysWindow > 0) {
        const cutoff = new Date(
          Date.now() - section.daysWindow * 24 * 60 * 60 * 1000
        );
        filter.createdAt = { $gte: cutoff };
      }

      const hotels = await Hotel.find(filter)
        .select("name city address images rating numReviews amenities createdAt")
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

      const priceMap = await this.getHotelPriceMap(hotels.map((h) => h._id));
      return this.hydrateHotels(hotels, userId, priceMap, "New");
    }

    // 4. Curated (admin-picked items in order) & Top Rated (optional pinned + auto fallback)
    const pinned: Array<{ itemId: mongoose.Types.ObjectId; itemType: "hotel" | "tour"; order: number }> =
      Array.isArray(section.items)
        ? [...section.items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        : [];

    const result: FeedCardItem[] = [];
    const seenKeys = new Set<string>();

    if (pinned.length > 0) {
      const hotelIds = pinned
        .filter((p) => p.itemType === "hotel")
        .map((p) => p.itemId);
      const tourIds = pinned
        .filter((p) => p.itemType === "tour")
        .map((p) => p.itemId);

      const [hotels, tours] = await Promise.all([
        hotelIds.length > 0
          ? Hotel.find({
              _id: { $in: hotelIds },
              isActive: true,
              verificationStatus: "verified",
            })
              .select("name city address images rating numReviews amenities")
              .lean()
          : Promise.resolve([]),
        tourIds.length > 0
          ? TourCompany.find({
              _id: { $in: tourIds },
              isActive: true,
              verificationStatus: "verified",
            })
              .select({ name: 1, location: 1, address: 1, features: 1, rating: 1, images: { $slice: 1 } })
              .lean()
          : Promise.resolve([]),
      ]);

      const priceMap = await this.getHotelPriceMap(hotels.map((h) => h._id));
      const [hydratedHotels, hydratedTours] = await Promise.all([
        this.hydrateHotels(hotels, userId, priceMap),
        this.hydrateTours(tours, userId),
      ]);

      const hotelCardMap = new Map(hydratedHotels.map((c) => [c.id, c]));
      const tourCardMap = new Map(hydratedTours.map((c) => [c.id, c]));

      for (const p of pinned) {
        const key = `${p.itemType}:${p.itemId.toString()}`;
        const card =
          p.itemType === "hotel"
            ? hotelCardMap.get(p.itemId.toString())
            : tourCardMap.get(p.itemId.toString());
        if (card && !seenKeys.has(key)) {
          seenKeys.add(key);
          result.push(card);
        }
      }
    }

    // For "curated" sections, NEVER auto-fill — keep them blank until admin explicitly adds items.
    // Only "top_rated" auto-fills remaining slots with highest-rated verified listings.
    if (result.length < limit && section.sectionType === "top_rated") {
      const remaining = limit - result.length;
      const scope = section.entityScope || "mixed";

      if (scope === "hotel" || scope === "mixed") {
        const hotelsWithRooms = await RoomType.distinct("hotelId", {
          isActive: true,
        });
        const hotelExclude = Array.from(seenKeys)
          .filter((k) => k.startsWith("hotel:"))
          .map((k) => new mongoose.Types.ObjectId(k.split(":")[1]));

        const fallbackHotels = await Hotel.find({
          _id: { $in: hotelsWithRooms, $nin: hotelExclude },
          isActive: true,
          verificationStatus: "verified",
        })
          .select("name city address images rating numReviews amenities isFeatured")
          .sort({ rating: -1, numReviews: -1, isFeatured: -1 })
          .limit(scope === "mixed" ? Math.ceil(remaining * 0.75) : remaining)
          .lean();

        const priceMap = await this.getHotelPriceMap(
          fallbackHotels.map((h) => h._id)
        );
        const hCards = await this.hydrateHotels(
          fallbackHotels,
          userId,
          priceMap,
          "Top Rated"
        );
        hCards.forEach((c) => {
          seenKeys.add(`hotel:${c.id}`);
          result.push(c);
        });
      }

      if (result.length < limit && (scope === "tour" || scope === "mixed")) {
        const companiesWithTours = await TourService.distinct("tour", {
          isActive: true,
        });
        const tourExclude = Array.from(seenKeys)
          .filter((k) => k.startsWith("tour:"))
          .map((k) => new mongoose.Types.ObjectId(k.split(":")[1]));

        const fallbackTours = await TourCompany.find({
          _id: { $in: companiesWithTours, $nin: tourExclude },
          isActive: true,
          verificationStatus: "verified",
        })
          .select({ name: 1, location: 1, address: 1, features: 1, rating: 1, images: { $slice: 1 } })
          .sort({ isFeatured: -1, "rating.average": -1, createdAt: -1 })
          .limit(limit - result.length)
          .lean();

        const tCards = await this.hydrateTours(fallbackTours, userId, "Experience");
        tCards.forEach((c) => {
          seenKeys.add(`tour:${c.id}`);
          result.push(c);
        });
      }
    }

    return result.slice(0, limit);
  }

  /**
   * Paginated public discovery feed for `/`
   */
  async getPaginatedFeed({
    page = 1,
    limit = 2,
    userId = null,
  }: {
    page?: number;
    limit?: number;
    userId?: any;
  }) {
    await this.seedSectionsIfEmpty();

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(10, Math.max(1, Number(limit) || 2));
    const skip = (pageNum - 1) * limitNum;

    const totalSections = await HomeSection.countDocuments({ isActive: true });
    const activeSlice = await HomeSection.find({ isActive: true })
      .sort({ order: 1, createdAt: 1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    const resolved = await Promise.all(
      activeSlice.map(async (section) => {
        const items = await this.resolveSectionItems(section, userId);
        return {
          section: {
            _id: section._id.toString(),
            key: section.key,
            title: section.title,
            subtitle: section.subtitle || "",
            sectionType: section.sectionType,
            entityScope: section.entityScope,
            limit: section.limit,
            maxPrice: section.maxPrice ?? null,
            daysWindow: section.daysWindow ?? null,
            bannerAfter: section.bannerAfter ?? null,
            order: section.order,
          },
          items,
        };
      })
    );

    const hasMore = skip + activeSlice.length < totalSections;

    return {
      sections: resolved.filter((s) => s.items.length > 0),
      page: pageNum,
      limit: limitNum,
      totalSections,
      hasMore,
      nextPage: hasMore ? pageNum + 1 : null,
    };
  }

  // ── Public / Admin Destinations CRUD ─────────────────────────────────────
  async getActiveDestinations() {
    await this.seedDestinationsIfEmpty();
    return HomeDestination.find({ isActive: true })
      .sort({ order: 1, createdAt: 1 })
      .lean();
  }

  async getAllDestinationsAdmin() {
    await this.seedDestinationsIfEmpty();
    return HomeDestination.find().sort({ order: 1, createdAt: 1 }).lean();
  }

  async createDestination(data: Partial<IHomeDestination>) {
    const last = await HomeDestination.findOne()
      .sort({ order: -1 })
      .select("order")
      .lean();
    const order =
      typeof data.order === "number"
        ? data.order
        : last && typeof last.order === "number"
          ? last.order + 1
          : 0;

    return HomeDestination.create({
      name: (data.name || "").trim(),
      cityQuery: (data.cityQuery || data.name || "").trim().toLowerCase(),
      state: (data.state || "India").trim(),
      tagline: (data.tagline || "").trim(),
      imageUrl: (data.imageUrl || "").trim(),
      linkOverride: (data.linkOverride || "").trim(),
      order,
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
    });
  }

  async updateDestination(id: string, data: Partial<IHomeDestination>) {
    const update: any = {};
    if (data.name !== undefined) update.name = data.name.trim();
    if (data.cityQuery !== undefined)
      update.cityQuery = data.cityQuery.trim().toLowerCase();
    if (data.state !== undefined) update.state = data.state.trim();
    if (data.tagline !== undefined) update.tagline = data.tagline.trim();
    if (data.imageUrl !== undefined) update.imageUrl = data.imageUrl.trim();
    if (data.linkOverride !== undefined)
      update.linkOverride = data.linkOverride.trim();
    if (data.order !== undefined) update.order = Number(data.order);
    if (data.isActive !== undefined) update.isActive = Boolean(data.isActive);

    const updated = await HomeDestination.findByIdAndUpdate(id, update, {
      new: true,
    });
    if (!updated) throw new Error("Destination card not found");
    return updated;
  }

  async toggleDestinationActive(id: string) {
    const doc = await HomeDestination.findById(id);
    if (!doc) throw new Error("Destination card not found");
    doc.isActive = !doc.isActive;
    return doc.save();
  }

  async deleteDestination(id: string) {
    const deleted = await HomeDestination.findByIdAndDelete(id);
    if (!deleted) throw new Error("Destination card not found");
    return deleted;
  }

  async reorderDestinations(items: { id: string; order: number }[]) {
    const ops = items.map((item) => ({
      updateOne: {
        filter: { _id: item.id },
        update: { $set: { order: Number(item.order) } },
      },
    }));
    if (ops.length > 0) await HomeDestination.bulkWrite(ops);
    return true;
  }

  async resetDefaultDestinations() {
    await HomeDestination.deleteMany({});
    return HomeDestination.insertMany(
      DEFAULT_HOME_DESTINATIONS.map((d) => ({ ...d, isActive: true }))
    );
  }

  // ── Admin Home Sections CRUD ─────────────────────────────────────────────
  async getAllSectionsAdmin() {
    await this.seedSectionsIfEmpty();
    const sections = await HomeSection.find()
      .sort({ order: 1, createdAt: 1 })
      .lean();

    // Hydrate basic display info (title, city, image) for any pinned items so admin UI displays names cleanly
    const hotelIds = new Set<string>();
    const tourIds = new Set<string>();
    for (const s of sections) {
      for (const p of s.items || []) {
        if (p.itemType === "hotel") hotelIds.add(p.itemId.toString());
        else tourIds.add(p.itemId.toString());
      }
    }

    const [hotels, tours] = await Promise.all([
      hotelIds.size > 0
        ? Hotel.find({ _id: { $in: Array.from(hotelIds) } })
            .select("name city address images")
            .lean()
        : Promise.resolve([]),
      tourIds.size > 0
        ? TourCompany.find({ _id: { $in: Array.from(tourIds) } })
            .select({ name: 1, location: 1, address: 1, images: { $slice: 1 } })
            .lean()
        : Promise.resolve([]),
    ]);

    const hMap = new Map(
      hotels.map((h: any) => [
        h._id.toString(),
        {
          itemId: h._id.toString(),
          itemType: "hotel" as const,
          name: h.name,
          city: h.address?.city || h.city || "India",
          image: h.images?.[0]?.url || "/hotels/room1.png",
        },
      ])
    );

    const tMap = new Map(
      tours.map((t: any) => [
        t._id.toString(),
        {
          itemId: t._id.toString(),
          itemType: "tour" as const,
          name: t.name,
          city: t.location?.city || t.address?.city || "India",
          image: t.images?.[0]?.url || "/tours/tour-image.png",
        },
      ])
    );

    return sections.map((s) => ({
      ...s,
      populatedItems: (s.items || [])
        .sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0))
        .map((p: any) => {
          const info =
            p.itemType === "hotel"
              ? hMap.get(p.itemId.toString())
              : tMap.get(p.itemId.toString());
          return info ? { ...info, order: p.order } : null;
        })
        .filter(Boolean),
    }));
  }

  async createSection(data: Partial<IHomeSection>) {
    const last = await HomeSection.findOne()
      .sort({ order: -1 })
      .select("order")
      .lean();
    const order =
      typeof data.order === "number"
        ? data.order
        : last && typeof last.order === "number"
          ? last.order + 1
          : 0;

    let key = slugifyKey(data.key || data.title || "");
    const existing = await HomeSection.findOne({ key }).select("_id").lean();
    if (existing) key = `${key}-${Date.now().toString().slice(-4)}`;

    const normalizedItems = Array.isArray(data.items)
      ? data.items
          .filter((p) => p && p.itemId && (p.itemType === "hotel" || p.itemType === "tour"))
          .map((p, idx) => ({
            itemId: new mongoose.Types.ObjectId(p.itemId),
            itemType: p.itemType,
            order: typeof p.order === "number" ? p.order : idx,
          }))
      : [];

    return HomeSection.create({
      key,
      title: (data.title || "").trim(),
      subtitle: (data.subtitle || "").trim(),
      sectionType: data.sectionType || "curated",
      entityScope: data.entityScope || "mixed",
      items: normalizedItems,
      maxPrice:
        typeof data.maxPrice === "number" && data.maxPrice > 0
          ? data.maxPrice
          : null,
      daysWindow:
        typeof data.daysWindow === "number" && data.daysWindow > 0
          ? data.daysWindow
          : null,
      limit: Math.min(30, Math.max(1, Number(data.limit) || 12)),
      bannerAfter:
        data.bannerAfter && ["A", "B", "C"].includes(data.bannerAfter)
          ? data.bannerAfter
          : null,
      order,
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
    });
  }

  async updateSection(id: string, data: Partial<IHomeSection>) {
    const update: any = {};
    if (data.title !== undefined) update.title = data.title.trim();
    if (data.subtitle !== undefined) update.subtitle = data.subtitle.trim();
    if (data.sectionType !== undefined) update.sectionType = data.sectionType;
    if (data.entityScope !== undefined) update.entityScope = data.entityScope;
    if (data.limit !== undefined)
      update.limit = Math.min(30, Math.max(1, Number(data.limit) || 12));
    if (data.maxPrice !== undefined)
      update.maxPrice =
        data.maxPrice === null || Number(data.maxPrice) <= 0
          ? null
          : Number(data.maxPrice);
    if (data.daysWindow !== undefined)
      update.daysWindow =
        data.daysWindow === null || Number(data.daysWindow) <= 0
          ? null
          : Number(data.daysWindow);
    if (data.bannerAfter !== undefined)
      update.bannerAfter =
        data.bannerAfter && ["A", "B", "C"].includes(data.bannerAfter)
          ? data.bannerAfter
          : null;
    if (data.order !== undefined) update.order = Number(data.order);
    if (data.isActive !== undefined) update.isActive = Boolean(data.isActive);

    if (Array.isArray(data.items)) {
      update.items = data.items
        .filter((p) => p && p.itemId && (p.itemType === "hotel" || p.itemType === "tour"))
        .map((p, idx) => ({
          itemId: new mongoose.Types.ObjectId(p.itemId),
          itemType: p.itemType,
          order: typeof p.order === "number" ? p.order : idx,
        }));
    }

    const updated = await HomeSection.findByIdAndUpdate(id, update, {
      new: true,
    });
    if (!updated) throw new Error("Home section not found");
    return updated;
  }

  async toggleSectionActive(id: string) {
    const doc = await HomeSection.findById(id);
    if (!doc) throw new Error("Home section not found");
    doc.isActive = !doc.isActive;
    return doc.save();
  }

  async deleteSection(id: string) {
    const deleted = await HomeSection.findByIdAndDelete(id);
    if (!deleted) throw new Error("Home section not found");
    return deleted;
  }

  async reorderSections(items: { id: string; order: number }[]) {
    const ops = items.map((item) => ({
      updateOne: {
        filter: { _id: item.id },
        update: { $set: { order: Number(item.order) } },
      },
    }));
    if (ops.length > 0) await HomeSection.bulkWrite(ops);
    return true;
  }

  async resetDefaultSections() {
    await HomeSection.deleteMany({});
    return HomeSection.insertMany(
      DEFAULT_HOME_SECTIONS.map((s) => ({ ...s, items: [], isActive: true }))
    );
  }

  // ── Admin catalog search for curated pickers (paginated) ─────────────────
  async searchCatalogItems({
    q = "",
    type = "all",
    page = 1,
    limit = 10,
  }: {
    q?: string;
    type?: string;
    page?: number;
    limit?: number;
  }) {
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(40, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;
    const trimmed = q.trim();
    const regex = trimmed ? { $regex: trimmed, $options: "i" } : null;

    const hotelFilter: any = {
      isActive: true,
      verificationStatus: "verified",
    };
    if (regex) {
      hotelFilter.$or = [
        { name: regex },
        { city: regex },
        { "address.city": regex },
      ];
    }

    const tourFilter: any = {
      isActive: true,
      verificationStatus: "verified",
    };
    if (regex) {
      tourFilter.$or = [
        { name: regex },
        { "location.city": regex },
        { "address.city": regex },
      ];
    }

    const includeHotels = type === "all" || type === "hotel";
    const includeTours = type === "all" || type === "tour";

    const [hotelTotal, tourTotal] = await Promise.all([
      includeHotels ? Hotel.countDocuments(hotelFilter) : Promise.resolve(0),
      includeTours ? TourCompany.countDocuments(tourFilter) : Promise.resolve(0),
    ]);

    const total = hotelTotal + tourTotal;
    const hotelSkip = includeHotels ? Math.min(skip, hotelTotal) : 0;
    const hotelTake = includeHotels
      ? Math.max(0, Math.min(limitNum, hotelTotal - skip))
      : 0;
    const tourSkip = includeTours ? Math.max(0, skip - hotelTotal) : 0;
    const tourTake = includeTours ? Math.max(0, limitNum - hotelTake) : 0;

    const [hotels, tours] = await Promise.all([
      hotelTake > 0
        ? Hotel.find(hotelFilter)
            .select("name city address images rating")
            .sort({ rating: -1, createdAt: -1, _id: 1 })
            .skip(hotelSkip)
            .limit(hotelTake)
            .lean()
        : Promise.resolve([]),
      tourTake > 0
        ? TourCompany.find(tourFilter)
            .select({
              name: 1,
              location: 1,
              address: 1,
              rating: 1,
              images: { $slice: 1 },
            })
            .sort({ "rating.average": -1, createdAt: -1, _id: 1 })
            .skip(tourSkip)
            .limit(tourTake)
            .lean()
        : Promise.resolve([]),
    ]);

    const items: Array<{
      itemId: string;
      itemType: "hotel" | "tour";
      name: string;
      city: string;
      image: string;
      rating: number;
    }> = [];

    hotels.forEach((h: any) => {
      items.push({
        itemId: h._id.toString(),
        itemType: "hotel",
        name: h.name,
        city: h.address?.city || h.city || "India",
        image: h.images?.[0]?.url || "/hotels/room1.png",
        rating: Number(h.rating || 0),
      });
    });

    tours.forEach((t: any) => {
      items.push({
        itemId: t._id.toString(),
        itemType: "tour",
        name: t.name,
        city: t.location?.city || t.address?.city || "India",
        image: t.images?.[0]?.url || "/tours/tour-image.png",
        rating: Number(t.rating?.average || 0),
      });
    });

    const totalPages = Math.max(1, Math.ceil(total / limitNum));
    const hasMore = skip + items.length < total;

    return {
      items,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages,
      hasMore,
      nextPage: hasMore ? pageNum + 1 : null,
    };
  }
}

export const homeDiscoveryService = new HomeDiscoveryService();
export default homeDiscoveryService;
