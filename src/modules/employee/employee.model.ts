import mongoose, { Document, Model, Schema } from "mongoose";
import bcrypt from "bcryptjs";

export type EmployeeRole =
  | "super_admin"
  | "admin"
  | "blog_editor"
  | "blog_author"
  | "seo_manager"
  | "reviewer"
  | "analyst";

export type PermissionLevel = "full" | "draft_only" | "blocked" | "hidden";

export interface IEmployeePermissions {
  posts: PermissionLevel;
  publishing: PermissionLevel;
  seoMetadata: PermissionLevel;
  categories: PermissionLevel;
  mediaLibrary: PermissionLevel;
}

export interface IEmployee extends Document {
  employeeId: string;
  email: string;
  password?: string;
  name: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  avatar?: string;
  department: "editorial" | "marketing" | "seo" | "operations" | "engineering" | "support";
  role: EmployeeRole;
  permissions: IEmployeePermissions;
  status: "invited" | "active" | "suspended" | "terminated";
  authorProfile?: mongoose.Types.ObjectId;
  invitedBy?: mongoose.Types.ObjectId;
  joinedAt?: Date;
  lastLoginAt?: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

export const DEFAULT_ROLE_PERMISSIONS: Record<EmployeeRole, IEmployeePermissions> = {
  super_admin: {
    posts: "full",
    publishing: "full",
    seoMetadata: "full",
    categories: "full",
    mediaLibrary: "full",
  },
  admin: {
    posts: "full",
    publishing: "full",
    seoMetadata: "full",
    categories: "full",
    mediaLibrary: "full",
  },
  blog_editor: {
    posts: "full",
    publishing: "full",
    seoMetadata: "full",
    categories: "full",
    mediaLibrary: "full",
  },
  blog_author: {
    posts: "draft_only",
    publishing: "blocked",
    seoMetadata: "draft_only",
    categories: "blocked",
    mediaLibrary: "full",
  },
  seo_manager: {
    posts: "full",
    publishing: "full",
    seoMetadata: "full",
    categories: "full",
    mediaLibrary: "full",
  },
  reviewer: {
    posts: "full",
    publishing: "blocked",
    seoMetadata: "blocked",
    categories: "blocked",
    mediaLibrary: "full",
  },
  analyst: {
    posts: "hidden",
    publishing: "hidden",
    seoMetadata: "blocked",
    categories: "hidden",
    mediaLibrary: "hidden",
  },
};

const permissionsSchema = new Schema<IEmployeePermissions>(
  {
    posts: {
      type: String,
      enum: ["full", "draft_only", "blocked", "hidden"],
      default: "draft_only",
    },
    publishing: {
      type: String,
      enum: ["full", "draft_only", "blocked", "hidden"],
      default: "blocked",
    },
    seoMetadata: {
      type: String,
      enum: ["full", "draft_only", "blocked", "hidden"],
      default: "hidden",
    },
    categories: {
      type: String,
      enum: ["full", "draft_only", "blocked", "hidden"],
      default: "blocked",
    },
    mediaLibrary: {
      type: String,
      enum: ["full", "draft_only", "blocked", "hidden"],
      default: "full",
    },
  },
  { _id: false }
);

const employeeSchema = new Schema<IEmployee>(
  {
    employeeId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Employee email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    password: {
      type: String,
      select: false,
      minlength: [8, "Password must be at least 8 characters"],
    },
    name: {
      type: String,
      required: [true, "Employee name is required"],
      trim: true,
    },
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    phoneNumber: { type: String, trim: true },
    avatar: { type: String, trim: true },
    department: {
      type: String,
      enum: ["editorial", "marketing", "seo", "operations", "engineering", "support"],
      default: "editorial",
    },
    role: {
      type: String,
      enum: [
        "super_admin",
        "admin",
        "blog_editor",
        "blog_author",
        "seo_manager",
        "reviewer",
        "analyst",
      ],
      required: true,
      default: "blog_author",
    },
    permissions: {
      type: permissionsSchema,
      default: () => DEFAULT_ROLE_PERMISSIONS.blog_author,
    },
    status: {
      type: String,
      enum: ["invited", "active", "suspended", "terminated"],
      default: "invited",
    },
    authorProfile: {
      type: Schema.Types.ObjectId,
      ref: "BlogAuthorProfile",
    },
    invitedBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
    },
    joinedAt: { type: Date },
    lastLoginAt: { type: Date },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Auto-assign permissions before save if not explicitly defined
employeeSchema.pre("save", async function () {
  if (this.isModified("role") && !this.isModified("permissions")) {
    const defaultPerms = DEFAULT_ROLE_PERMISSIONS[this.role];
    if (defaultPerms) {
      this.permissions = { ...defaultPerms };
    }
  }

  // Hash password if modified
  if (this.isModified("password") && this.password) {
    this.password = await bcrypt.hash(this.password, 12);
  }

  // Generate employeeId if missing
  if (!this.employeeId) {
    const randomHex = Math.random().toString(36).substring(2, 6).toUpperCase();
    const year = new Date().getFullYear();
    this.employeeId = `EMP-${year}-${randomHex}`;
  }
});

// Sync to Better Auth account collection if present
employeeSchema.post("save", async function (doc) {
  if (doc?.password) {
    try {
      const db = mongoose.connection.db;
      if (db) {
        const empIdStr = doc._id.toString();
        await db.collection("account").updateOne(
          {
            $or: [
              { userId: doc._id, providerId: "credential" },
              { userId: empIdStr, providerId: "credential" },
              { accountId: empIdStr, providerId: "credential" },
            ],
          },
          {
            $set: {
              userId: doc._id,
              accountId: empIdStr,
              providerId: "credential",
              password: doc.password,
              updatedAt: new Date(),
            },
            $setOnInsert: {
              createdAt: doc.createdAt || new Date(),
            },
          },
          { upsert: true }
        );

        // Also ensure user shadow document exists in Better Auth 'users' collection
        await db.collection("users").updateOne(
          { _id: doc._id },
          {
            $set: {
              email: doc.email,
              name: doc.name || `${doc.firstName || ""} ${doc.lastName || ""}`.trim() || doc.email,
              role: doc.role,
              avatar: doc.avatar,
              emailVerified: true,
              isEmployee: true,
              updatedAt: new Date(),
            },
            $setOnInsert: {
              createdAt: doc.createdAt || new Date(),
            },
          },
          { upsert: true }
        );
      }
    } catch (syncErr: any) {
      console.error("Failed to sync Better Auth account on employee save:", syncErr?.message || syncErr);
    }
  }
});

// Compare password instance method
employeeSchema.methods.comparePassword = async function (
  candidatePassword: string
): Promise<boolean> {
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

export const Employee: Model<IEmployee> =
  (mongoose.models.Employee as Model<IEmployee>) ||
  mongoose.model<IEmployee>("Employee", employeeSchema);

export default Employee;

