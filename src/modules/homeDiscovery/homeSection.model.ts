import mongoose, { Document, Model, Schema } from "mongoose";

export type HomeSectionType =
  | "destinations"
  | "curated"
  | "budget_friendly"
  | "new_on_platform"
  | "top_rated";

export type HomeEntityScope = "hotel" | "tour" | "mixed" | "destination";

export interface IHomeSectionPinnedItem {
  itemId: mongoose.Types.ObjectId;
  itemType: "hotel" | "tour";
  order: number;
}

export interface IHomeSection extends Document {
  key: string;
  title: string;
  subtitle: string;
  sectionType: HomeSectionType;
  entityScope: HomeEntityScope;
  items: IHomeSectionPinnedItem[];
  maxPrice: number | null;
  daysWindow: number | null;
  limit: number;
  bannerAfter: "A" | "B" | "C" | null;
  order: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const pinnedItemSchema = new Schema<IHomeSectionPinnedItem>(
  {
    itemId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    itemType: {
      type: String,
      enum: ["hotel", "tour"],
      required: true,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { _id: false }
);

const homeSectionSchema = new Schema<IHomeSection>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    subtitle: {
      type: String,
      default: "",
      trim: true,
    },
    sectionType: {
      type: String,
      enum: ["destinations", "curated", "budget_friendly", "new_on_platform", "top_rated"],
      required: true,
      index: true,
    },
    entityScope: {
      type: String,
      enum: ["hotel", "tour", "mixed", "destination"],
      default: "hotel",
    },
    items: {
      type: [pinnedItemSchema],
      default: [],
    },
    maxPrice: {
      type: Number,
      default: null,
    },
    daysWindow: {
      type: Number,
      default: null,
    },
    limit: {
      type: Number,
      default: 12,
      min: 1,
      max: 30,
    },
    bannerAfter: {
      type: String,
      enum: ["A", "B", "C", null],
      default: null,
    },
    order: {
      type: Number,
      default: 0,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

homeSectionSchema.index({ isActive: 1, order: 1 });

const HomeSection: Model<IHomeSection> =
  mongoose.models.HomeSection ||
  mongoose.model<IHomeSection>("HomeSection", homeSectionSchema);

export default HomeSection;
