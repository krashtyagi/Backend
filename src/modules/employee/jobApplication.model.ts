import mongoose, { Document, Model, Schema } from "mongoose";

export interface IJobApplication extends Document {
  name: string;
  email: string;
  phoneNumber?: string;
  roleApplied:
    | "blog_author"
    | "blog_editor"
    | "seo_manager"
    | "reviewer"
    | "analyst"
    | "other";
  portfolioUrl?: string;
  resumeUrl?: string;
  experience?: string;
  coverLetter?: string;
  status: "pending" | "reviewed" | "shortlisted" | "rejected" | "invited";
  adminNotes?: string;
  reviewedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const jobApplicationSchema = new Schema<IJobApplication>(
  {
    name: {
      type: String,
      required: [true, "Applicant name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Applicant email is required"],
      lowercase: true,
      trim: true,
      index: true,
    },
    phoneNumber: {
      type: String,
      trim: true,
    },
    roleApplied: {
      type: String,
      enum: [
        "blog_author",
        "blog_editor",
        "seo_manager",
        "reviewer",
        "analyst",
        "other",
      ],
      required: true,
      default: "blog_author",
    },
    portfolioUrl: {
      type: String,
      trim: true,
    },
    resumeUrl: {
      type: String,
      trim: true,
    },
    experience: {
      type: String,
      trim: true,
    },
    coverLetter: {
      type: String,
      trim: true,
      maxlength: 3000,
    },
    status: {
      type: String,
      enum: ["pending", "reviewed", "shortlisted", "rejected", "invited"],
      default: "pending",
      index: true,
    },
    adminNotes: {
      type: String,
      trim: true,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
    },
  },
  {
    timestamps: true,
  }
);

jobApplicationSchema.index({ email: 1, roleApplied: 1 });

export const JobApplication: Model<IJobApplication> =
  (mongoose.models.JobApplication as Model<IJobApplication>) ||
  mongoose.model<IJobApplication>("JobApplication", jobApplicationSchema);

export default JobApplication;

