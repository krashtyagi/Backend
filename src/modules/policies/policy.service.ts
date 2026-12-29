import Policy from "./policy.model.js";
import GlobalHotelPolicy, {
  GLOBAL_HOTEL_POLICY_DEFAULTS,
} from "./globalPolicy.model.js";
import logger from "../../shared/utils/logger.js";

// Create or Update Hotel Policy
export const upsertPolicy = async (hotelId: any, data: any) => {
  try {
    return await Policy.findOneAndUpdate(
      { hotelId },
      { $set: data },
      { new: true, upsert: true, runValidators: true },
    );
  } catch (error) {
    logger.error("Service Error: upsertPolicy", error);
    throw error;
  }
};

// Get global default hotel policy (singleton managed from Admin Settings)
export const getGlobalDefaultPolicy = async () => {
  try {
    const doc = await GlobalHotelPolicy.findOne({
      key: GLOBAL_HOTEL_POLICY_DEFAULTS.key,
    }).lean();
    return doc ? { ...GLOBAL_HOTEL_POLICY_DEFAULTS, ...doc } : { ...GLOBAL_HOTEL_POLICY_DEFAULTS };
  } catch (error) {
    logger.error("Service Error: getGlobalDefaultPolicy", error);
    throw error;
  }
};

// Upsert global default hotel policy
export const upsertGlobalDefaultPolicy = async (data: Record<string, any>) => {
  try {
    return await GlobalHotelPolicy.findOneAndUpdate(
      { key: GLOBAL_HOTEL_POLICY_DEFAULTS.key },
      { $set: { ...data, key: GLOBAL_HOTEL_POLICY_DEFAULTS.key } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();
  } catch (error) {
    logger.error("Service Error: upsertGlobalDefaultPolicy", error);
    throw error;
  }
};

// Get hotel policy merged over global default policy
export const getPolicyByHotel = async (hotelId: any) => {
  try {
    const [globalPolicy, hotelPolicy] = await Promise.all([
      getGlobalDefaultPolicy(),
      Policy.findOne({ hotelId }).lean(),
    ]);

    if (!hotelPolicy) {
      return globalPolicy;
    }

    const merged: Record<string, any> = { ...globalPolicy };
    for (const [key, value] of Object.entries(hotelPolicy)) {
      if (value === undefined || value === null) continue;
      if (typeof value === "string" && value.trim() === "") continue;
      merged[key] = value;
    }
    return merged;
  } catch (error) {
    logger.error("Service Error: getPolicyByHotel", error);
    throw error;
  }
};

export class PolicyService {
  async upsertPolicy(hotelId: any, data: any) {
    return upsertPolicy(hotelId, data);
  }

  async getPolicyByHotel(hotelId: any) {
    return getPolicyByHotel(hotelId);
  }

  async getGlobalDefaultPolicy() {
    return getGlobalDefaultPolicy();
  }

  async upsertGlobalDefaultPolicy(data: Record<string, any>) {
    return upsertGlobalDefaultPolicy(data);
  }
}

export const policyService = new PolicyService();

export default policyService;
