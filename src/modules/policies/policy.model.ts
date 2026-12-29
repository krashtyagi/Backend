import mongoose, { Document, Model, Schema, Types } from "mongoose";

export interface IHotelPolicy extends Document {
  hotelId: Types.ObjectId;
  checkInTime?: string;
  checkInNote?: string;
  checkOutTime?: string;
  checkOutNote?: string;
  cancellationPolicy?: string;
  prepaymentRequired?: boolean;
  childrenAllowed?: boolean;
  childrenPolicy?: string;
  extraBedPolicy?: string;
  ageRestriction?: string;
  smokingAllowed?: boolean;
  smokingPolicy?: string;
  petsAllowed?: boolean;
  petPolicy?: string;
  quietHours?: string;
  createdAt: Date;
  updatedAt: Date;
}

const policySchema = new Schema<IHotelPolicy>(
  {
    hotelId: {
      type: Schema.Types.ObjectId,
      ref: "Hotel",
      required: true,
      unique: true,
    },

    checkInTime: String,
    checkInNote: String,
    checkOutTime: String,
    checkOutNote: String,

    cancellationPolicy: String,
    prepaymentRequired: Boolean,

    childrenAllowed: Boolean,
    childrenPolicy: String,
    extraBedPolicy: String,
    ageRestriction: String,

    smokingAllowed: Boolean,
    smokingPolicy: String,
    petsAllowed: Boolean,
    petPolicy: String,
    quietHours: String,
  },
  { timestamps: true },
);

const HotelPolicy: Model<IHotelPolicy> = mongoose.model<IHotelPolicy>("HotelPolicy", policySchema);

export default HotelPolicy;
export { HotelPolicy };

