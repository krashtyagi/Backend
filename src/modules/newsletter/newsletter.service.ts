import NewsletterSubscriber, {
  NewsletterStatus,
} from "./newsletter.model.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isValidEmail = (email: string) => EMAIL_REGEX.test(email.trim());

export class NewsletterService {
  async subscribe(rawEmail: string, source = "footer") {
    const email = String(rawEmail || "").trim().toLowerCase();
    if (!isValidEmail(email)) {
      const err: any = new Error("Please enter a valid email address.");
      err.statusCode = 400;
      throw err;
    }

    const existing = await NewsletterSubscriber.findOne({ email });
    if (existing) {
      if (existing.status === "unsubscribed") {
        existing.status = "subscribed";
        existing.subscribedAt = new Date();
        existing.unsubscribedAt = null;
        existing.source = source || existing.source;
        await existing.save();
        return { subscriber: existing, alreadySubscribed: false, resubscribed: true };
      }
      return { subscriber: existing, alreadySubscribed: true, resubscribed: false };
    }

    const subscriber = await NewsletterSubscriber.create({
      email,
      status: "subscribed",
      source: source || "footer",
      subscribedAt: new Date(),
    });
    return { subscriber, alreadySubscribed: false, resubscribed: false };
  }

  async listAdmin({
    page = 1,
    limit = 20,
    search = "",
    status = "all",
  }: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
  }) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const filter: Record<string, any> = {};

    if (status === "subscribed" || status === "unsubscribed") {
      filter.status = status;
    }
    if (search && search.trim()) {
      filter.email = { $regex: search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    }

    const [items, total, totalAll, totalSubscribed, totalUnsubscribed] =
      await Promise.all([
        NewsletterSubscriber.find(filter)
          .sort({ subscribedAt: -1, createdAt: -1 })
          .skip((safePage - 1) * safeLimit)
          .limit(safeLimit)
          .lean(),
        NewsletterSubscriber.countDocuments(filter),
        NewsletterSubscriber.countDocuments({}),
        NewsletterSubscriber.countDocuments({ status: "subscribed" }),
        NewsletterSubscriber.countDocuments({ status: "unsubscribed" }),
      ]);

    const totalPages = Math.max(1, Math.ceil(total / safeLimit));

    return {
      items,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages,
        hasMore: safePage < totalPages,
      },
      stats: {
        total: totalAll,
        subscribed: totalSubscribed,
        unsubscribed: totalUnsubscribed,
      },
    };
  }

  async updateStatus(id: string, status: NewsletterStatus) {
    const update: Record<string, any> = { status };
    if (status === "unsubscribed") {
      update.unsubscribedAt = new Date();
    } else {
      update.subscribedAt = new Date();
      update.unsubscribedAt = null;
    }
    return NewsletterSubscriber.findByIdAndUpdate(id, { $set: update }, { new: true }).lean();
  }

  async deleteSubscriber(id: string) {
    return NewsletterSubscriber.findByIdAndDelete(id).lean();
  }
}

export const newsletterService = new NewsletterService();
export default newsletterService;
