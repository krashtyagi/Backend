import mongoose, { Document, Model, Schema } from "mongoose";

export interface IGlobalHotelPolicy extends Document {
  key: string;
  checkInTime: string;
  checkInNote: string;
  checkOutTime: string;
  checkOutNote: string;
  cancellationPolicy: string;
  prepaymentRequired: boolean;
  childrenAllowed: boolean;
  childrenPolicy: string;
  extraBedPolicy: string;
  ageRestriction: string;
  quietHours: string;
  smokingAllowed: boolean;
  smokingPolicy: string;
  petsAllowed: boolean;
  petPolicy: string;
  createdAt: Date;
  updatedAt: Date;
}

export const GLOBAL_HOTEL_POLICY_DEFAULTS = {
  key: "default_hotel_policy",
  checkInTime: "12:00 PM – 11:00 PM",
  checkInNote:
    "Please notify the property in advance if you expect to arrive after 11:00 PM.",
  checkOutTime: "08:00 AM – 11:00 AM",
  checkOutNote: "Late check-out is subject to availability and room turnover.",
  cancellationPolicy:
    "Cancellation and prepayment policies vary by room type and rate plan. Please review specific conditions when selecting your room option.",
  prepaymentRequired: false,
  childrenAllowed: true,
  childrenPolicy: "Children of all ages are welcome.",
  extraBedPolicy:
    "Extra beds and cribs are subject to availability and room capacity.",
  ageRestriction:
    "Primary guest must be at least 18 years of age with a valid government-issued photo ID.",
  quietHours: "22:00 (10:00 PM) and 07:00 (7:00 AM)",
  smokingAllowed: false,
  smokingPolicy:
    "Smoking is strictly prohibited indoors. Designated outdoor smoking areas are available.",
  petsAllowed: false,
  petPolicy: "Pets are not allowed on the property.",
};

const globalPolicySchema = new Schema<IGlobalHotelPolicy>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: GLOBAL_HOTEL_POLICY_DEFAULTS.key,
    },
    checkInTime: { type: String, default: GLOBAL_HOTEL_POLICY_DEFAULTS.checkInTime },
    checkInNote: { type: String, default: GLOBAL_HOTEL_POLICY_DEFAULTS.checkInNote },
    checkOutTime: { type: String, default: GLOBAL_HOTEL_POLICY_DEFAULTS.checkOutTime },
    checkOutNote: { type: String, default: GLOBAL_HOTEL_POLICY_DEFAULTS.checkOutNote },
    cancellationPolicy: {
      type: String,
      default: GLOBAL_HOTEL_POLICY_DEFAULTS.cancellationPolicy,
    },
    prepaymentRequired: {
      type: Boolean,
      default: GLOBAL_HOTEL_POLICY_DEFAULTS.prepaymentRequired,
    },
    childrenAllowed: {
      type: Boolean,
      default: GLOBAL_HOTEL_POLICY_DEFAULTS.childrenAllowed,
    },
    childrenPolicy: {
      type: String,
      default: GLOBAL_HOTEL_POLICY_DEFAULTS.childrenPolicy,
    },
    extraBedPolicy: {
      type: String,
      default: GLOBAL_HOTEL_POLICY_DEFAULTS.extraBedPolicy,
    },
    ageRestriction: {
      type: String,
      default: GLOBAL_HOTEL_POLICY_DEFAULTS.ageRestriction,
    },
    quietHours: { type: String, default: GLOBAL_HOTEL_POLICY_DEFAULTS.quietHours },
    smokingAllowed: {
      type: Boolean,
      default: GLOBAL_HOTEL_POLICY_DEFAULTS.smokingAllowed,
    },
    smokingPolicy: {
      type: String,
      default: GLOBAL_HOTEL_POLICY_DEFAULTS.smokingPolicy,
    },
    petsAllowed: {
      type: Boolean,
      default: GLOBAL_HOTEL_POLICY_DEFAULTS.petsAllowed,
    },
    petPolicy: { type: String, default: GLOBAL_HOTEL_POLICY_DEFAULTS.petPolicy },
  },
  {
    timestamps: true,
    collection: "global_hotel_policies",
  },
);

const GlobalHotelPolicy: Model<IGlobalHotelPolicy> =
  mongoose.models.GlobalHotelPolicy ||
  mongoose.model<IGlobalHotelPolicy>("GlobalHotelPolicy", globalPolicySchema);

export default GlobalHotelPolicy;
export { GlobalHotelPolicy };
