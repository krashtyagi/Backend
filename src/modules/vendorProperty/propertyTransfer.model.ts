import mongoose, { Document, Model, Schema, Types } from "mongoose";

export interface IPropertyTransferRequest extends Document {
  propertyId: Types.ObjectId;
  propertyName: string;
  serviceType: "hotel" | "adventure" | "cab" | "bike" | "tour";
  senderVendorId: Types.ObjectId;
  senderUserId: Types.ObjectId;
  receiverVendorId: Types.ObjectId;
  receiverUserId: Types.ObjectId;
  receiverEmail: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  reason?: string;
  adminRemark?: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const propertyTransferRequestSchema = new Schema<IPropertyTransferRequest>(
  {
    propertyId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    propertyName: {
      type: String,
      required: true,
      trim: true,
    },
    serviceType: {
      type: String,
      enum: ["hotel", "adventure", "cab", "bike", "tour"],
      required: true,
      index: true,
    },
    senderVendorId: {
      type: Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
      index: true,
    },
    senderUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    receiverVendorId: {
      type: Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
      index: true,
    },
    receiverUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    receiverEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "cancelled"],
      default: "pending",
      index: true,
    },
    reason: {
      type: String,
      trim: true,
      default: "",
    },
    adminRemark: {
      type: String,
      trim: true,
      default: "",
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    reviewedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

propertyTransferRequestSchema.index({ propertyId: 1, status: 1 });
propertyTransferRequestSchema.index({ senderVendorId: 1, status: 1 });
propertyTransferRequestSchema.index({ receiverVendorId: 1, status: 1 });

const PropertyTransferRequest: Model<IPropertyTransferRequest> =
  mongoose.model<IPropertyTransferRequest>(
    "PropertyTransferRequest",
    propertyTransferRequestSchema
  );

export default PropertyTransferRequest;
export { PropertyTransferRequest };
