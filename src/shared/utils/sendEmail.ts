// require("dotenv").config();

// const transporter = nodemailer.createTransport({
//   service: "gmail",
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASS,
//   },
// });

// const sendWhatsAppOTP = async (phone, otp) => {
//   try {
//     const cleanNumber = phone.replace("+91", "");

//     await axios.post(
//       "https://api.interakt.ai/v1/public/message/",
//       {
//         countryCode: "91",
//         phoneNumber: cleanNumber,
//         type: "Template",
//         template: {
//           name: "otp_verification_trivllo",
//           languageCode: "en",
//           bodyValues: [otp],
//           buttonValues: {
//             0: [otp],
//           },
//         },
//       },
//       {
//         headers: {
//           Authorization: `Basic ${process.env.INTERAKT_API_KEY}`,
//           "Content-Type": "application/json",
//         },
//       },
//     );
//   } catch (error) {
//     console.error(error.response?.data || error.message);
//     throw new Error("Failed to send WhatsApp OTP");
//   }
// };

// const sendOTPEmail = async (email, otp) => {
//   try {
//     const mailOptions = {
//       from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
//       to: email,
//       subject: `Verify Your Email for ${trivlloData.company_name} – OTP Inside`,
//       html: `
//         <div style="font-family: Arial, sans-serif; color: #333;">
//           <h2>Welcome to ${trivlloData.company_name} 🚀</h2>
//           <p>Your One-Time Password (OTP) is:</p>
//           <h1 style="letter-spacing: 3px;">${otp}</h1>
//           <p>This OTP is valid for 10 minutes.</p>
//           <p>If you did not request this, please ignore.</p>
//           <br/>
//           <p>— Team ${trivlloData.company_name}</p>
//         </div>
//       `,
//     };

//     await transporter.sendMail(mailOptions);
//   } catch (err) {
//     logger.error(`${trivlloData.company_name} email send failed:`, err.message);
//     throw err;
//   }
// };

// const sendBookingConfirmationEmail = async (email, details) => {
//   try {
//     const mailOptions = {
//       from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
//       to: email,
//       subject: `Booking Confirmed! Reference: ${details.bookingId}`,
//       html: `
//         <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333; max-width: 600px; border: 1px solid #eee; padding: 20px; border-radius: 15px;">
//           <h2 style="color: #f97316;">Booking Confirmed! 🥳</h2>
//           <p>Hi <strong>${details.customerName}</strong>,</p>
//           <p>Pack your bags! Your stay at <strong>${details.hotelName}</strong> has been successfully booked.</p>

//           <div style="background: #f8fafc; padding: 15px; border-radius: 10px; margin: 20px 0;">
//             <p style="margin: 5px 0;"><strong>Booking ID:</strong> ${details.bookingId}</p>
//             <p style="margin: 5px 0;"><strong>Room Type:</strong> ${details.roomName}</p>
//             <p style="margin: 5px 0;"><strong>Check-in:</strong> ${new Date(details.checkIn).toLocaleDateString()}</p>
//             <p style="margin: 5px 0;"><strong>Check-out:</strong> ${new Date(details.checkOut).toLocaleDateString()}</p>
//             <p style="margin: 5px 0; color: #16a34a;"><strong>Total Paid:</strong> ₹${details.amount}</p>
//           </div>

//           <p>If you have any questions, feel free to reply to this email.</p>
//           <p>Happy Travels,<br/><strong>Team ${trivlloData.company_name}</strong></p>
//         </div>
//       `,
//     };

//     await transporter.sendMail(mailOptions);
//   } catch (err) {
//     logger.error(`${trivlloData.company_name} booking email send failed:`, err.message);
//     throw err;
//   }
// };

// const sendAdminVendorNotificationEmail = async (vendor, hotel = null) => {
//   try {
//     const subject = "🚨 New Vendor Submission Received";

//     const mailOptions = {
//       from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
//       to: process.env.ADMIN_EMAIL,
//       subject,
//       html: `
//         <h2>New Vendor Request 🚀</h2>

//         <p><b>Business Name:</b> ${vendor.businessName || "N/A"}</p>
//         <p><b>Email:</b> ${vendor.businessEmail || "N/A"}</p>
//         <p><b>Phone:</b> ${vendor.businessPhone || "N/A"}</p>
//         <p><b>City:</b> ${vendor.city || "N/A"}</p>
//         <p><b>Service Type:</b> ${vendor.serviceType}</p>

//         ${
//           hotel
//             ? `
//           <hr/>
//           <h3>Hotel Info</h3>
//           <p><b>Name:</b> ${hotel.name}</p>
//           <p><b>City:</b> ${hotel.city}</p>
//           <p><b>Address:</b> ${typeof hotel.address === 'object' && hotel.address !== null ? (hotel.address.formattedAddress || hotel.address.streetAddress || hotel.city || '') : (hotel.address || '')}</p>
//         `
//             : ""
//         }

//         <br/>
//         <p>Please review and take action from admin panel.</p>
//       `,
//     };

//     await transporter.sendMail(mailOptions);
//   } catch (err) {
//     logger.error("Admin vendor email failed:", err.message);
//     throw err;
//   }
// };

// const sendVendorSubmissionConfirmationEmail = async (vendor) => {
//   try {
//     const subject = "Your Request is Under Review ⏳";

//     const mailOptions = {
//       from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
//       to: vendor.businessEmail,
//       subject,
//       html: `
//         <h2>Hello ${vendor.businessName || "Vendor"},</h2>

//         <p>Thank you for submitting your business on <b>${trivlloData.company_name}</b> 🚀</p>

//         <p>Your request is currently under review by our team.</p>

//         <p>⏳ You will be notified once it's approved.</p>

//         <br/>

//         <p>— Team ${trivlloData.company_name}</p>
//       `,
//     };

//     await transporter.sendMail(mailOptions);
//   } catch (err) {
//     logger.error(`${trivlloData.company_name} confirmation email failed:`, err.message);
//     throw err;
//   }
// };

// const sendVendorApprovalEmail = async (vendor) => {
//   try {
//     const subject = "🎉 Your Vendor Application is Approved!";

//     const mailOptions = {
//       from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
//       to: vendor.businessEmail,
//       subject,
//       html: `
//         <div style="font-family: Arial, sans-serif; color: #333;">
//           <h2>Congratulations ${vendor.businessName || "Vendor"} 🎉</h2>

//           <p>Your application has been <b style="color: green;">approved</b> by our team.</p>

//           <p>You can now:</p>
//           <ul>
//             <li>Login to your dashboard</li>
//             <li>Add your listings (Hotel, Cab, etc.)</li>
//             <li>Start receiving bookings 🚀</li>
//           </ul>

//           <br/>

//           <p>We’re excited to have you onboard!</p>

//           <p>— Team ${trivlloData.company_name}</p>
//         </div>
//       `,
//     };

//     await transporter.sendMail(mailOptions);
//   } catch (err) {
//     logger.error(`${trivlloData.company_name} approval email failed:`, err.message);
//     throw err;
//   }
// };

// const sendVendorRejectionEmail = async (vendor) => {
//   try {
//     const subject = "❌ Your Vendor Application Needs Changes";

//     // reasons ko readable list me convert
//     let reasonsHtml = "<p>No specific reasons provided.</p>";
//     if (
//       vendor.rejectionReasons &&
//       Object.keys(vendor.rejectionReasons).length
//     ) {
//       reasonsHtml = "<ul>";
//       for (const [step, reason] of Object.entries(vendor.rejectionReasons)) {
//         reasonsHtml += `<li><b>Step ${step}:</b> ${reason}</li>`;
//       }
//       reasonsHtml += "</ul>";
//     }

//     const mailOptions = {
//       from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
//       to: vendor.businessEmail,
//       subject,
//       html: `
//         <div style="font-family: Arial, sans-serif; color: #333;">
//           <h2>Hello ${vendor.businessName || "Vendor"},</h2>

//           <p>Your application has been <b style="color: red;">rejected</b> for now.</p>

//           <p><b>Issues to fix:</b></p>
//           ${reasonsHtml}

//           <p>Please log in, fix the above issues, and resubmit your application.</p>

//           <br/>
//           <p>— Team ${trivlloData.company_name}</p>
//         </div>
//       `,
//     };

//     await transporter.sendMail(mailOptions);
//   } catch (err) {
//     logger.error(`${trivlloData.company_name} rejection email failed:`, err.message);
//     throw err;
//   }
// };

// const sendAccountDeletionApprovedEmail = async (email, firstName) => {
//   try {
//     const mailOptions = {
//       from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
//       to: email,
//       subject: "Account Deletion Request Approved",
//       html: `
//         <div style="font-family: Arial, sans-serif; color: #333;">
//           <h2>Account Deleted Successfully</h2>

//           <p>Hello ${firstName},</p>

//           <p>Your account deletion request has been reviewed and approved.</p>

//           <p>Your account and associated personal information have been permanently removed from our platform.</p>

//           <p>Thank you for being a part of ${trivlloData.company_name}.</p>

//           <br />
//           <p>— Team ${trivlloData.company_name}</p>
//         </div>
//       `,
//     };

//     await transporter.sendMail(mailOptions);
//   } catch (err) {
//     logger.error(`${trivlloData.company_name} account deletion approved email failed:`, err.message);
//     throw err;
//   }
// };

// const sendAccountDeletionRejectedEmail = async (email, firstName) => {
//   try {
//     const mailOptions = {
//       from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
//       to: email,
//       subject: "Account Deletion Request Rejected",
//       html: `
//         <div style="font-family: Arial, sans-serif; color: #333;">
//           <h2>Account Deletion Request Update</h2>

//           <p>Hello ${firstName},</p>

//           <p>We have reviewed your account deletion request.</p>

//           <p>Your request could not be approved at this time.</p>

//           <p>Your account remains active and accessible.</p>

//           <br />
//           <p>— Team ${trivlloData.company_name}</p>
//         </div>
//       `,
//     };

//     await transporter.sendMail(mailOptions);
//   } catch (err) {
//     logger.error(`${trivlloData.company_name} account deletion rejected email failed:`, err.message);
//     throw err;
//   }
// };

// const sendAccountDeletionApprovedWhatsApp = async (phone, firstName) => {
//   try {
//     const cleanNumber = phone.replace("+91", "");

//     await axios.post(
//       "https://api.interakt.ai/v1/public/message/",
//       {
//         countryCode: "91",
//         phoneNumber: cleanNumber,
//         type: "Template",
//         template: {
//           name: "account_delete_approved",
//           languageCode: "en",
//           bodyValues: [firstName],
//         },
//       },
//       {
//         headers: {
//           Authorization: `Basic ${process.env.INTERAKT_API_KEY}`,
//           "Content-Type": "application/json",
//         },
//       },
//     );
//   } catch (error) {
//     logger.error(
//       "Account deletion approved WhatsApp failed:",
//       error.response?.data || error.message,
//     );
//   }
// };

// const sendAccountDeletionRejectedWhatsApp = async (phone, firstName) => {
//   try {
//     const cleanNumber = phone.replace("+91", "");

//     await axios.post(
//       "https://api.interakt.ai/v1/public/message/",
//       {
//         countryCode: "91",
//         phoneNumber: cleanNumber,
//         type: "Template",
//         template: {
//           name: "account_delete_rejected",
//           languageCode: "en",
//           bodyValues: [firstName],
//         },
//       },
//       {
//         headers: {
//           Authorization: `Basic ${process.env.INTERAKT_API_KEY}`,
//           "Content-Type": "application/json",
//         },
//       },
//     );
//   } catch (error) {
//     logger.error(
//       "Account deletion rejected WhatsApp failed:",
//       error.response?.data || error.message,
//     );
//   }
// };
// const sendVendorBookingNotificationEmail = async (emails, details) => {
//   try {
//     const recipientEmails = Array.isArray(emails)
//       ? emails.filter(email => email && typeof email === 'string' && email.trim() !== '')
//       : typeof emails === 'string' ? [emails] : [];

//     if (recipientEmails.length === 0) {
//       logger.warn("No valid recipient emails provided for vendor booking notification.");
//       return;
//     }

//     const mailOptions = {
//       from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
//       to: recipientEmails.join(", "),
//       subject: `🚨 New Booking Alert! Reference: ${details.bookingReference}`,
//       html: `
//         <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333; max-width: 600px; border: 1px solid #eee; padding: 20px; border-radius: 15px;">
//           <h2 style="color: #f97316; margin-top: 0;">New Booking Received! 🚀</h2>
//           <p>Hello,</p>
//           <p>Congratulations! You have received a new booking for your service on <strong>${trivlloData.company_name}</strong>.</p>

//           <div style="background: #f8fafc; padding: 15px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #f97316;">
//             <h3 style="margin-top: 0; color: #1e293b;">Service details</h3>
//             <p style="margin: 5px 0;"><strong>Service Type:</strong> ${details.serviceType.toUpperCase()}</p>
//             <p style="margin: 5px 0;"><strong>Service Name:</strong> ${details.serviceName}</p>
//             <p style="margin: 5px 0;"><strong>Booking Reference:</strong> ${details.bookingReference}</p>
//             <p style="margin: 5px 0;"><strong>Booking Date:</strong> ${details.bookingDate}</p>
//             ${details.extraDetails ? `<p style="margin: 5px 0;"><strong>Details:</strong> ${details.extraDetails}</p>` : ''}
//             <p style="margin: 5px 0; color: #16a34a;"><strong>Earnings / Paid:</strong> ₹${details.totalAmount}</p>
//           </div>

//           <div style="background: #f8fafc; padding: 15px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #3b82f6;">
//             <h3 style="margin-top: 0; color: #1e293b;">Customer Details</h3>
//             <p style="margin: 5px 0;"><strong>Name:</strong> ${details.customerName}</p>
//             <p style="margin: 5px 0;"><strong>Email:</strong> ${details.customerEmail}</p>
//             <p style="margin: 5px 0;"><strong>Phone Number:</strong> ${details.customerPhone}</p>
//           </div>

//           <p>Please check your vendor dashboard for full details and updates.</p>
//           <p>Best Regards,<br/><strong>Team ${trivlloData.company_name}</strong></p>
//         </div>
//       `,
//     };

//     await transporter.sendMail(mailOptions);
//   } catch (err) {
//     logger.error(`${trivlloData.company_name} vendor booking notification email send failed:`, err.message);
//     throw err;
//   }
// };

// module.exports = {
//   sendWhatsAppOTP,
//   sendOTPEmail,
//   sendBookingConfirmationEmail,
//   sendAdminVendorNotificationEmail,
//   sendVendorSubmissionConfirmationEmail,
//   sendVendorApprovalEmail,
//   sendVendorRejectionEmail,
//   sendAccountDeletionApprovedEmail,
//   sendAccountDeletionApprovedWhatsApp,
//   sendAccountDeletionRejectedEmail,
//   sendAccountDeletionRejectedWhatsApp,
//   sendVendorBookingNotificationEmail,
// };
import nodemailer from "nodemailer";
import axios, { AxiosError } from "axios";
import logger from "../utils/logger.js";

// Define company name constants or import from your config/constants file
const trivlloData = {
  company_name: "Trivllo",
};

// Define interfaces for function parameters
export interface BookingDetails {
  bookingId: string;
  customerName: string;
  hotelName: string;
  roomName: string;
  checkIn: string | Date;
  checkOut: string | Date;
  amount: number | string;
}

export interface VendorDetails {
  businessName?: string;
  businessEmail: string;
  businessPhone?: string;
  city?: string;
  serviceType: string;
  rejectionReasons?: Record<string, string>;
}

export interface HotelDetails {
  name: string;
  city: string;
  address: string | { formattedAddress?: string; streetAddress?: string };
}

export interface VendorBookingDetails {
  bookingReference: string;
  serviceType: string;
  serviceName: string;
  bookingDate: string;
  extraDetails?: string;
  totalAmount: number | string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 587,
  secure: false, // Use STARTTLS on port 587 (bypasses ISP port 465 blocks)
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  tls: {
    rejectUnauthorized: false,
  },
  connectionTimeout: 8000,
});

export const sendWhatsAppOTP = async (
  phone: string,
  otp: string,
): Promise<void> => {
  try {
    const cleanNumber = phone.replace("+91", "");

    await axios.post(
      "https://api.interakt.ai/v1/public/message/",
      {
        countryCode: "91",
        phoneNumber: cleanNumber,
        type: "Template",
        template: {
          name: "otp_verification_trivllo",
          languageCode: "en",
          bodyValues: [otp],
          buttonValues: {
            0: [otp],
          },
        },
      },
      {
        headers: {
          Authorization: `Basic ${process.env.INTERAKT_API_KEY}`,
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    const err = error as AxiosError<{ message?: string } | any>;
    logger.error(err.response?.data || err.message);
    throw new Error("Failed to send WhatsApp OTP");
  }
};

export const sendOTPEmail = async (
  email: string,
  otp: string,
): Promise<void> => {
  logger.info(`====================================================`);
  logger.info(`🔑 [AUTH] VERIFICATION OTP FOR ${email}: ${otp}`);
  logger.info(`====================================================`);
  try {
    const mailOptions = {
      from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `Verify Your Email for ${trivlloData.company_name} – OTP Inside`,
      html: `
        <div style="font-family: Arial, sans-serif; color: #333;">
          <h2>Welcome to ${trivlloData.company_name} 🚀</h2>
          <p>Your One-Time Password (OTP) is:</p>
          <h1 style="letter-spacing: 3px;">${otp}</h1>
          <p>This OTP is valid for 10 minutes.</p>
          <p>If you did not request this, please ignore.</p>
          <br/>
          <p>— Team ${trivlloData.company_name}</p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
  } catch (err) {
    const error = err as Error;
    logger.error(
      `${trivlloData.company_name} email send failed: ${error.message}`
    );

    // If local network or ISP blocks SMTP (e.g. ETIMEDOUT on port 465/587),
    // in development/non-production mode, log the OTP so registration flow can continue smoothly
    if (process.env.NODE_ENV !== "production") {
      logger.warn(`[DEV MODE] SMTP network timeout ignored. Continue signup using OTP: ${otp}`);
      return;
    }

    throw error;
  }
};

export const sendBookingConfirmationEmail = async (
  email: string,
  details: BookingDetails,
): Promise<void> => {
  try {
    const mailOptions = {
      from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `Booking Confirmed! Reference: ${details.bookingId}`,
      html: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333; max-width: 600px; border: 1px solid #eee; padding: 20px; border-radius: 15px;">
          <h2 style="color: #f97316;">Booking Confirmed! 🥳</h2>
          <p>Hi <strong>${details.customerName}</strong>,</p>
          <p>Pack your bags! Your stay at <strong>${details.hotelName}</strong> has been successfully booked.</p>
          
          <div style="background: #f8fafc; padding: 15px; border-radius: 10px; margin: 20px 0;">
            <p style="margin: 5px 0;"><strong>Booking ID:</strong> ${details.bookingId}</p>
            <p style="margin: 5px 0;"><strong>Room Type:</strong> ${details.roomName}</p>
            <p style="margin: 5px 0;"><strong>Check-in:</strong> ${new Date(details.checkIn).toLocaleDateString()}</p>
            <p style="margin: 5px 0;"><strong>Check-out:</strong> ${new Date(details.checkOut).toLocaleDateString()}</p>
            <p style="margin: 5px 0; color: #16a34a;"><strong>Total Paid:</strong> ₹${details.amount}</p>
          </div>

          <p>If you have any questions, feel free to reply to this email.</p>
          <p>Happy Travels,<br/><strong>Team ${trivlloData.company_name}</strong></p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
  } catch (err) {
    const error = err as Error;
    logger.error(
      `${trivlloData.company_name} booking email send failed:`,
      error.message,
    );
    throw error;
  }
};

export const sendAdminVendorNotificationEmail = async (
  vendor: VendorDetails,
  hotel: HotelDetails | null = null,
): Promise<void> => {
  try {
    const subject = "🚨 New Vendor Submission Received";

    let hotelAddressStr = "";
    if (hotel) {
      if (typeof hotel.address === "object" && hotel.address !== null) {
        hotelAddressStr =
          hotel.address.formattedAddress ||
          hotel.address.streetAddress ||
          hotel.city ||
          "";
      } else {
        hotelAddressStr = hotel.address || "";
      }
    }

    const mailOptions = {
      from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
      to: process.env.ADMIN_EMAIL,
      subject,
      html: `
        <h2>New Vendor Request 🚀</h2>

        <p><b>Business Name:</b> ${vendor.businessName || "N/A"}</p>
        <p><b>Email:</b> ${vendor.businessEmail || "N/A"}</p>
        <p><b>Phone:</b> ${vendor.businessPhone || "N/A"}</p>
        <p><b>City:</b> ${vendor.city || "N/A"}</p>
        <p><b>Service Type:</b> ${vendor.serviceType}</p>

        ${
          hotel
            ? `
          <hr/>
          <h3>Hotel Info</h3>
          <p><b>Name:</b> ${hotel.name}</p>
          <p><b>City:</b> ${hotel.city}</p>
          <p><b>Address:</b> ${hotelAddressStr}</p>
        `
            : ""
        }

        <br/>
        <p>Please review and take action from admin panel.</p>
      `,
    };

    await transporter.sendMail(mailOptions);
  } catch (err) {
    const error = err as Error;
    logger.error("Admin vendor email failed:", error.message);
    throw error;
  }
};

export const sendVendorSubmissionConfirmationEmail = async (
  vendor: VendorDetails,
): Promise<void> => {
  try {
    const subject = "Your Request is Under Review ⏳";

    const mailOptions = {
      from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
      to: vendor.businessEmail,
      subject,
      html: `
        <h2>Hello ${vendor.businessName || "Vendor"},</h2>

        <p>Thank you for submitting your business on <b>${trivlloData.company_name}</b> 🚀</p>

        <p>Your request is currently under review by our team.</p>

        <p>⏳ You will be notified once it's approved.</p>

        <br/>

        <p>— Team ${trivlloData.company_name}</p>
      `,
    };

    await transporter.sendMail(mailOptions);
  } catch (err) {
    const error = err as Error;
    logger.error(
      `${trivlloData.company_name} confirmation email failed:`,
      error.message,
    );
    throw error;
  }
};

export const sendVendorApprovalEmail = async (
  vendor: VendorDetails,
): Promise<void> => {
  try {
    const subject = "🎉 Your Vendor Application is Approved!";

    const mailOptions = {
      from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
      to: vendor.businessEmail,
      subject,
      html: `
        <div style="font-family: Arial, sans-serif; color: #333;">
          <h2>Congratulations ${vendor.businessName || "Vendor"} 🎉</h2>

          <p>Your application has been <b style="color: green;">approved</b> by our team.</p>

          <p>You can now:</p>
          <ul>
            <li>Login to your dashboard</li>
            <li>Add your listings (Hotel, Cab, etc.)</li>
            <li>Start receiving bookings 🚀</li>
          </ul>

          <br/>

          <p>We’re excited to have you onboard!</p>

          <p>— Team ${trivlloData.company_name}</p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
  } catch (err) {
    const error = err as Error;
    logger.error(
      `${trivlloData.company_name} approval email failed:`,
      error.message,
    );
    throw error;
  }
};

export const sendVendorRejectionEmail = async (
  vendor: VendorDetails,
): Promise<void> => {
  try {
    const subject = "❌ Your Vendor Application Needs Changes";

    let reasonsHtml = "<p>No specific reasons provided.</p>";
    if (
      vendor.rejectionReasons &&
      Object.keys(vendor.rejectionReasons).length
    ) {
      reasonsHtml = "<ul>";
      for (const [step, reason] of Object.entries(vendor.rejectionReasons)) {
        reasonsHtml += `<li><b>Step ${step}:</b> ${reason}</li>`;
      }
      reasonsHtml += "</ul>";
    }

    const mailOptions = {
      from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
      to: vendor.businessEmail,
      subject,
      html: `
        <div style="font-family: Arial, sans-serif; color: #333;">
          <h2>Hello ${vendor.businessName || "Vendor"},</h2>

          <p>Your application has been <b style="color: red;">rejected</b> for now.</p>

          <p><b>Issues to fix:</b></p>
          ${reasonsHtml}

          <p>Please log in, fix the above issues, and resubmit your application.</p>

          <br/>
          <p>— Team ${trivlloData.company_name}</p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
  } catch (err) {
    const error = err as Error;
    logger.error(
      `${trivlloData.company_name} rejection email failed:`,
      error.message,
    );
    throw error;
  }
};

export const sendAccountDeletionApprovedEmail = async (
  email: string,
  firstName: string,
): Promise<void> => {
  try {
    const mailOptions = {
      from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Account Deletion Request Approved",
      html: `
        <div style="font-family: Arial, sans-serif; color: #333;">
          <h2>Account Deleted Successfully</h2>

          <p>Hello ${firstName},</p>

          <p>Your account deletion request has been reviewed and approved.</p>

          <p>Your account and associated personal information have been permanently removed from our platform.</p>

          <p>Thank you for being a part of ${trivlloData.company_name}.</p>

          <br />
          <p>— Team ${trivlloData.company_name}</p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
  } catch (err) {
    const error = err as Error;
    logger.error(
      `${trivlloData.company_name} account deletion approved email failed:`,
      error.message,
    );
    throw error;
  }
};

export const sendAccountDeletionRejectedEmail = async (
  email: string,
  firstName: string,
): Promise<void> => {
  try {
    const mailOptions = {
      from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Account Deletion Request Rejected",
      html: `
        <div style="font-family: Arial, sans-serif; color: #333;">
          <h2>Account Deletion Request Update</h2>

          <p>Hello ${firstName},</p>

          <p>We have reviewed your account deletion request.</p>

          <p>Your request could not be approved at this time.</p>

          <p>Your account remains active and accessible.</p>

          <br />
          <p>— Team ${trivlloData.company_name}</p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
  } catch (err) {
    const error = err as Error;
    logger.error(
      `${trivlloData.company_name} account deletion rejected email failed:`,
      error.message,
    );
    throw error;
  }
};

export const sendAccountDeletionApprovedWhatsApp = async (
  phone: string,
  firstName: string,
): Promise<void> => {
  try {
    const cleanNumber = phone.replace("+91", "");

    await axios.post(
      "https://api.interakt.ai/v1/public/message/",
      {
        countryCode: "91",
        phoneNumber: cleanNumber,
        type: "Template",
        template: {
          name: "account_delete_approved",
          languageCode: "en",
          bodyValues: [firstName],
        },
      },
      {
        headers: {
          Authorization: `Basic ${process.env.INTERAKT_API_KEY}`,
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    const err = error as AxiosError<{ message?: string } | any>;
    logger.error(
      "Account deletion approved WhatsApp failed:",
      err.response?.data || err.message,
    );
  }
};

export const sendAccountDeletionRejectedWhatsApp = async (
  phone: string,
  firstName: string,
): Promise<void> => {
  try {
    const cleanNumber = phone.replace("+91", "");

    await axios.post(
      "https://api.interakt.ai/v1/public/message/",
      {
        countryCode: "91",
        phoneNumber: cleanNumber,
        type: "Template",
        template: {
          name: "account_delete_rejected",
          languageCode: "en",
          bodyValues: [firstName],
        },
      },
      {
        headers: {
          Authorization: `Basic ${process.env.INTERAKT_API_KEY}`,
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    const err = error as AxiosError<{ message?: string } | any>;
    logger.error(
      "Account deletion rejected WhatsApp failed:",
      err.response?.data || err.message,
    );
  }
};

export const sendVendorBookingNotificationEmail = async (
  emails: string | string[],
  details: VendorBookingDetails,
): Promise<void> => {
  try {
    const recipientEmails = Array.isArray(emails)
      ? emails.filter(
          (email) => email && typeof email === "string" && email.trim() !== "",
        )
      : typeof emails === "string"
        ? [emails]
        : [];

    if (recipientEmails.length === 0) {
      logger.warn(
        "No valid recipient emails provided for vendor booking notification.",
      );
      return;
    }

    const mailOptions = {
      from: `"${trivlloData.company_name} Support" <${process.env.EMAIL_USER}>`,
      to: recipientEmails.join(", "),
      subject: `🚨 New Booking Alert! Reference: ${details.bookingReference}`,
      html: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333; max-width: 600px; border: 1px solid #eee; padding: 20px; border-radius: 15px;">
          <h2 style="color: #f97316; margin-top: 0;">New Booking Received! 🚀</h2>
          <p>Hello,</p>
          <p>Congratulations! You have received a new booking for your service on <strong>${trivlloData.company_name}</strong>.</p>
          
          <div style="background: #f8fafc; padding: 15px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #f97316;">
            <h3 style="margin-top: 0; color: #1e293b;">Service details</h3>
            <p style="margin: 5px 0;"><strong>Service Type:</strong> ${details.serviceType.toUpperCase()}</p>
            <p style="margin: 5px 0;"><strong>Service Name:</strong> ${details.serviceName}</p>
            <p style="margin: 5px 0;"><strong>Booking Reference:</strong> ${details.bookingReference}</p>
            <p style="margin: 5px 0;"><strong>Booking Date:</strong> ${details.bookingDate}</p>
            ${details.extraDetails ? `<p style="margin: 5px 0;"><strong>Details:</strong> ${details.extraDetails}</p>` : ""}
            <p style="margin: 5px 0; color: #16a34a;"><strong>Earnings / Paid:</strong> ₹${details.totalAmount}</p>
          </div>

          <div style="background: #f8fafc; padding: 15px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #3b82f6;">
            <h3 style="margin-top: 0; color: #1e293b;">Customer Details</h3>
            <p style="margin: 5px 0;"><strong>Name:</strong> ${details.customerName}</p>
            <p style="margin: 5px 0;"><strong>Email:</strong> ${details.customerEmail}</p>
            <p style="margin: 5px 0;"><strong>Phone Number:</strong> ${details.customerPhone}</p>
          </div>

          <p>Please check your vendor dashboard for full details and updates.</p>
          <p>Best Regards,<br/><strong>Team ${trivlloData.company_name}</strong></p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
  } catch (err) {
    const error = err as Error;
    logger.error(
      `${trivlloData.company_name} vendor booking notification email send failed:`,
      error.message,
    );
    throw error;
  }
};
