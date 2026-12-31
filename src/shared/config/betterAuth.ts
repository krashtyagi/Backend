import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { createAuthMiddleware } from "better-auth/api";
import { bearer } from "better-auth/plugins";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const { MongoClient } = mongoose.mongo;
const client = new MongoClient(process.env.MONGO_URI as string);
const db = client.db();

const authBaseURL = (
  process.env.BACKEND_URL ||
  process.env.BETTER_AUTH_URL ||
  "http://localhost:5000"
)
  .trim()
  .replace(/\/+$/, "");

let authUrl: URL | null = null;
try {
  authUrl = new URL(authBaseURL);
} catch {
  authUrl = null;
}

const isHttps = authUrl?.protocol === "https:";
const authHostname = authUrl?.hostname.toLowerCase() || "";
const isLocalHost =
  authHostname === "localhost" ||
  authHostname === "127.0.0.1" ||
  authHostname === "::1" ||
  authHostname === "[::1]";
const cookieDomain = process.env.COOKIE_DOMAIN?.trim() || ".trivllo.com";
const normalizedCookieDomain = cookieDomain.replace(/^\./, "").toLowerCase();
const hostnameMatchesCookieDomain =
  Boolean(authHostname) &&
  Boolean(normalizedCookieDomain) &&
  (authHostname === normalizedCookieDomain ||
    authHostname.endsWith(`.${normalizedCookieDomain}`));
const enableCrossSubDomainCookies =
  isHttps && !isLocalHost && hostnameMatchesCookieDomain;

export const auth = betterAuth({
  plugins: [bearer()],
  database: mongodbAdapter(db, { client }),

  secret: process.env.BETTER_AUTH_SECRET,

  baseURL: authBaseURL,
  basePath: "/api/auth",

  trustedOrigins: [
    process.env.FRONTEND_URL || "http://localhost:3000",
    process.env.VENDOR_URL || "http://localhost:3001",
    process.env.ADMIN_URL || "http://localhost:3002",
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:3002",
    "http://localhost:5000",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001",
    "http://127.0.0.1:3002",
    "http://127.0.0.1:5000",
    "https://trivllo.com",
    "https://www.trivllo.com",
    "https://admin.trivllo.com",
    "https://partner.trivllo.com",
    "https://vendor.trivllo.com",
  ],

  emailAndPassword: {
    enabled: true,
    password: {
      hash: async (password: string) => bcrypt.hash(password, 12),
      verify: async ({ hash, password }: { hash: string; password: string }) =>
        bcrypt.compare(password, hash),
    },
  },

  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    },
  },

  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "apple", "facebook"],
      requireLocalEmailVerified: false,
      updateUserInfoOnLink: true,
    },
  },

  onAPIError: {
    errorURL: `${process.env.FRONTEND_URL || "http://localhost:3000"}/auth-callback`,
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days (matches current JWT expiry)
    updateAge: 60 * 60 * 24, // Update session age every 24 hours
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // 5 minutes
    },
  },

  user: {
    modelName: "users",
    additionalFields: {
      role: {
        type: "string",
        defaultValue: "user",
        input: true,
      },
      isVendor: {
        type: "boolean",
        defaultValue: false,
      },
      firstName: {
        type: "string",
        required: false,
      },
      lastName: {
        type: "string",
        required: false,
      },
      phoneNumber: {
        type: "string",
        required: false,
      },
      avatar: {
        type: "string",
        required: false,
      },
    },
  },

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-in/email") {
        try {
          const email = (ctx.body as any)?.email?.toLowerCase()?.trim();
          if (email) {
            const user = await db.collection("users").findOne({ email });
            if (user && user.password) {
              // Ensure name field is present on the users document for Better Auth
              if (!user.name) {
                const fullName =
                  [user.firstName, user.lastName].filter(Boolean).join(" ") ||
                  email.split("@")[0] ||
                  "User";
                await db
                  .collection("users")
                  .updateOne({ _id: user._id }, { $set: { name: fullName } });
              }

              const userIdStr = user._id.toString();
              if (!user.emailVerified) {
                await db
                  .collection("users")
                  .updateOne(
                    { _id: user._id },
                    { $set: { emailVerified: true } },
                  );
              }

              const userObjId = mongoose.isValidObjectId(user._id)
                ? new mongoose.Types.ObjectId(user._id)
                : user._id;

              // Ensure corresponding account document exists with providerId: "credential"
              await db.collection("account").updateOne(
                {
                  $or: [
                    { userId: userObjId, providerId: "credential" },
                    { userId: userIdStr, providerId: "credential" },
                    { accountId: userIdStr, providerId: "credential" },
                  ],
                },
                {
                  $set: {
                    userId: userObjId,
                    accountId: userIdStr,
                    providerId: "credential",
                    password: user.password,
                    updatedAt: new Date(),
                  },
                  $setOnInsert: {
                    createdAt: user.createdAt || new Date(),
                  },
                },
                { upsert: true },
              );
            }
          }
        } catch (err: any) {
          console.error(
            "Better Auth before sign-in hook error:",
            err?.message || err,
          );
        }
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      try {
        if (ctx.path.startsWith("/callback")) {
          const sessionToken =
            (ctx.context as any)?.session?.token ||
            (ctx.context as any)?.newSession?.session?.token ||
            (ctx.context as any)?.sessionToken;
          const location =
            (ctx as any).getHeader?.("Location") ||
            (ctx as any).responseHeader?.get?.("Location") ||
            (ctx as any).responseHeaders?.get?.("location");
          if (location && sessionToken && !location.includes("token=")) {
            const sep = location.includes("?") ? "&" : "?";
            (ctx as any).setHeader?.("Location", `${location}${sep}token=${sessionToken}`);
          }
        }
      } catch (err: any) {
        console.error("Better Auth after callback hook error:", err?.message || err);
      }
    }),
  },

  databaseHooks: {
    user: {
      create: {
        after: async (user: any) => {
          try {
            const { reconcileGuestBookings } =
              await import("../utils/reconcileGuestBookings.js");
            if (user?.id && user?.email) {
              await reconcileGuestBookings(user.id, user.email);
            }

            // Sync firstName and lastName from name if missing
            if (user?.name && (!user.firstName || !user.lastName)) {
              const parts = user.name.split(" ");
              const firstName = parts[0] || "";
              const lastName = parts.slice(1).join(" ") || "";
              const userIdObj = mongoose.isValidObjectId(user.id)
                ? new mongoose.Types.ObjectId(user.id)
                : user.id;
              await db
                .collection("users")
                .updateOne(
                  { _id: userIdObj, firstName: { $exists: false } },
                  { $set: { firstName, lastName } },
                );
            }

            if (user?.role === "vendor" || user?.isVendor) {
              const Vendor = (
                await import("../../modules/vendors/vendor.model.js")
              ).default;
              const existing = await Vendor.findOne({ userId: user.id });
              if (!existing) {
                await Vendor.create({
                  userId: user.id,
                  status: "draft",
                  currentStep: 1,
                  registrationStep: 1,
                  isSubmitted: false,
                  isActive: true,
                  isBlocked: false,
                });
              }
            }
          } catch (hookErr: any) {
            console.error(
              "Better Auth user create hook error:",
              hookErr?.message,
            );
          }
        },
      },
    },
  },

  advanced: {
    crossSubDomainCookies: {
      enabled: enableCrossSubDomainCookies,
      ...(enableCrossSubDomainCookies ? { domain: cookieDomain } : {}),
    },
    defaultCookieAttributes: {
      sameSite: isHttps ? "none" : "lax",
      secure: isHttps,
    },
  },
});

export type Session = typeof auth.$Infer.Session;
