import VendorBank from "./bank.model.js";
import Vendor from "../vendors/vendor.model.js";
import logger from "../../shared/utils/logger.js";

// Get bank details for vendor
export const getBankDetails = async (vendorId: any) => {
  try {
    const bank = await VendorBank.findOne({ vendorId, isActive: true }).select(
      "+accountNumber +ifscCode +upiId"
    );
    return bank;
  } catch (error) {
    logger.error("Service Error: getBankDetails", error);
    throw error;
  }
};

// Create or update bank details (used in registration or from settings)
export const createBankDetails = async (vendor: any, bankData: any) => {
  try {
    // If during initial onboarding and status is rejected, check rejection
    if (vendor.status === "rejected" && !vendor.rejectedSteps?.includes(3)) {
      throw new Error("Fix required step first");
    }

    // UPSERT BANK
    let bank = await VendorBank.findOne({ vendorId: vendor._id }).select(
      "+accountNumber +ifscCode +upiId"
    );

    if (bank) {
      bank.accountHolderName = bankData.accountHolderName || bank.accountHolderName;
      bank.bankName = bankData.bankName || bank.bankName;
      if (bankData.accountNumber) bank.accountNumber = bankData.accountNumber;
      if (bankData.ifscCode) bank.ifscCode = bankData.ifscCode;
      if (bankData.branchName !== undefined) bank.branchName = bankData.branchName;
      if (bankData.upiId !== undefined) bank.upiId = bankData.upiId;
      if (bankData.bankProof) bank.bankProof = bankData.bankProof;
      bank.verificationStatus = "pending";
      await bank.save();
    } else {
      bank = await VendorBank.create({
        vendorId: vendor._id,
        accountHolderName: bankData.accountHolderName,
        bankName: bankData.bankName,
        accountNumber: bankData.accountNumber,
        ifscCode: bankData.ifscCode,
        branchName: bankData.branchName,
        upiId: bankData.upiId,
        bankProof: bankData.bankProof,
        verificationStatus: "pending",
      });
    }

    // Mark skippedBankDetails as false since details are provided
    vendor.skippedBankDetails = false;

    // STEP UPDATE (only advance step if currently at step 2 in onboarding)
    if (vendor.currentStep === 2) {
      vendor.currentStep = 3;
      vendor.registrationStep = Math.max(vendor.registrationStep, 3);
    }

    if (vendor.rejectedSteps?.includes(3)) {
      vendor.rejectedSteps = vendor.rejectedSteps.filter(
        (s: number) => s !== 3
      );
    }

    if (vendor.rejectionReasons) {
      delete vendor.rejectionReasons["3"];
    }

    if (!vendor.isSubmitted && (!vendor.rejectedSteps || vendor.rejectedSteps.length === 0)) {
      vendor.status = "draft";
    }

    await vendor.save();

    return bank;
  } catch (error) {
    logger.error("Service Error: createBankDetails", error);
    throw error;
  }
};

const bank_service = {
  getBankDetails,
  createBankDetails,
};

export default bank_service;
