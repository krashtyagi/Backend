import mongoose, { Document, Model, Schema } from "mongoose";

export interface IHomeDestination extends Document {
  name: string;
  cityQuery: string;
  state: string;
  tagline: string;
  imageUrl: string;
  linkOverride?: string;
  order: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const homeDestinationSchema = new Schema<IHomeDestination>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    cityQuery: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    state: {
      type: String,
      default: "India",
      trim: true,
    },
    tagline: {
      type: String,
      default: "",
      trim: true,
    },
    imageUrl: {
      type: String,
      required: true,
      trim: true,
    },
    linkOverride: {
      type: String,
      default: "",
      trim: true,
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

homeDestinationSchema.index({ isActive: 1, order: 1 });

const HomeDestination: Model<IHomeDestination> =
  mongoose.models.HomeDestination ||
  mongoose.model<IHomeDestination>("HomeDestination", homeDestinationSchema);

export default HomeDestination;
