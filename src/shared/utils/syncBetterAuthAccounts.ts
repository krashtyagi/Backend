import mongoose from "mongoose";
import logger from "./logger.js";

/**
 * Ensures all existing users in the `users` collection have a corresponding
 * `account` document for Better Auth email/password credentials, and that
 * any Google OAuth accounts point to the real `users` document.
 */
export async function syncBetterAuthAccounts(): Promise<void> {
  try {
    const db = mongoose.connection.db;
    if (!db) {
      logger.warn("Database not ready for Better Auth account synchronization");
      return;
    }

    const usersCol = db.collection("users");
    const accountCol = db.collection("account");
    const legacyUserCol = db.collection("user");

    // 0. Ensure all existing users have emailVerified: true for Better Auth OAuth account linking
    await usersCol.updateMany(
      { emailVerified: { $ne: true } },
      { $set: { emailVerified: true } }
    );

    // 1. Sync all users with a password to the `account` collection for credential auth
    const usersWithPassword = await usersCol
      .find({ password: { $exists: true, $ne: null } })
      .toArray();

    let credentialSyncCount = 0;
    for (const user of usersWithPassword) {
      if (!user.password) continue;

      const fullName =
        user.name ||
        [user.firstName, user.lastName].filter(Boolean).join(" ") ||
        user.email?.split("@")[0] ||
        "User";

      // If user is missing name or emailVerified, set it for Better Auth compatibility
      const updateFields: any = {};
      if (!user.name) {
        updateFields.name = fullName;
      }
      if (user.emailVerified !== true) {
        updateFields.emailVerified = true;
      }
      if (Object.keys(updateFields).length > 0) {
        await usersCol.updateOne({ _id: user._id }, { $set: updateFields });
      }

      const userIdStr = user._id.toString();
      const existingAccount = await accountCol.findOne({
        $or: [
          { userId: userIdStr, providerId: "credential" },
          { userId: user._id, providerId: "credential" },
        ],
      });

      if (!existingAccount || existingAccount.password !== user.password || typeof existingAccount.userId !== "string") {
        await accountCol.updateOne(
          {
            $or: [
              { userId: userIdStr, providerId: "credential" },
              { userId: user._id, providerId: "credential" },
            ],
          },
          {
            $set: {
              userId: userIdStr,
              accountId: userIdStr,
              providerId: "credential",
              password: user.password,
              updatedAt: new Date(),
            },
            $setOnInsert: {
              createdAt: user.createdAt || new Date(),
            },
          },
          { upsert: true }
        );
        credentialSyncCount++;
      }

      // Ensure any OAuth accounts (like google) pointing to this user also have string userId
      await accountCol.updateMany(
        { userId: user._id, providerId: { $ne: "credential" } },
        { $set: { userId: userIdStr } }
      );
    }

    // 2. Link any OAuth accounts (e.g. Google) created in singular `user` back to real `users`
    const singularUsers = await legacyUserCol.find({}).toArray();
    for (const su of singularUsers) {
      if (!su.email) continue;
      const realUser = await usersCol.findOne({ email: su.email.toLowerCase() });
      if (realUser) {
        const realUserIdStr = realUser._id.toString();
        // Update account documents pointing to singular user to point to realUser._id (as string)
        await accountCol.updateMany(
          { $or: [{ userId: su._id }, { userId: su._id?.toString() }] },
          { $set: { userId: realUserIdStr } }
        );
      }
    }

    logger.info(
      `Better Auth account sync completed. Synced ${credentialSyncCount} credential accounts. Total users: ${usersWithPassword.length}`
    );
  } catch (error: any) {
    logger.error(`Error syncing Better Auth accounts: ${error?.message || error}`);
  }
}
