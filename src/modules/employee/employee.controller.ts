import { Request, Response } from "express";
import Employee, { DEFAULT_ROLE_PERMISSIONS, EmployeeRole } from "./employee.model.js";
import JobApplication from "./jobApplication.model.js";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "trivllo-secret-key";

// ── Public: Submit Job Application ──
export const applyJob = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      name,
      email,
      phoneNumber,
      roleApplied,
      portfolioUrl,
      resumeUrl,
      experience,
      coverLetter,
    } = req.body;

    if (!name || !email || !roleApplied) {
      res.status(400).json({
        success: false,
        message: "Name, email, and role applied are required",
      });
      return;
    }

    // Check if an application is already pending for this email and role
    const existing = await JobApplication.findOne({
      email: email.toLowerCase().trim(),
      roleApplied,
      status: { $in: ["pending", "reviewed", "shortlisted"] },
    });

    if (existing) {
      res.status(409).json({
        success: false,
        message:
          "You have already submitted an active application for this role. Our editorial team will get in touch shortly!",
      });
      return;
    }

    const application = await JobApplication.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      phoneNumber: phoneNumber?.trim(),
      roleApplied,
      portfolioUrl: portfolioUrl || undefined,
      resumeUrl: resumeUrl || undefined,
      experience: experience || undefined,
      coverLetter: coverLetter || undefined,
      status: "pending",
    });

    res.status(201).json({
      success: true,
      message:
        "Thank you! Your application has been received. Our editorial team will review your portfolio and send you an onboarding invitation if shortlisted.",
      data: application,
    });
  } catch (error: any) {
    console.error("Job Application Error:", error);
    res.status(500).json({
      success: false,
      message: error?.message || "Internal server error submitting application",
    });
  }
};

// ── Admin: List Job Applications ──
export const listJobApplications = async (req: Request, res: Response): Promise<void> => {
  try {
    const { status, role } = req.query;
    const filter: any = {};
    if (status) filter.status = status;
    if (role) filter.roleApplied = role;

    const applications = await JobApplication.find(filter).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: applications });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error?.message });
  }
};

// ── Admin: Update Job Application Status ──
export const updateJobApplicationStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;

    const app = await JobApplication.findByIdAndUpdate(
      id,
      {
        ...(status && { status }),
        ...(adminNotes !== undefined && { adminNotes }),
      },
      { new: true }
    );

    if (!app) {
      res.status(404).json({ success: false, message: "Application not found" });
      return;
    }

    res.status(200).json({ success: true, data: app });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error?.message });
  }
};

// ── Employee Login ──
export const loginEmployee = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
      return;
    }

    const employee = await Employee.findOne({
      email: email.toLowerCase().trim(),
    }).select("+password");

    if (!employee || !employee.password) {
      res.status(401).json({
        success: false,
        message: "Invalid employee credentials",
      });
      return;
    }

    const isMatch = await employee.comparePassword(password);
    if (!isMatch) {
      res.status(401).json({
        success: false,
        message: "Invalid employee credentials",
      });
      return;
    }

    if (employee.status !== "active") {
      res.status(403).json({
        success: false,
        message: `Employee account is ${employee.status}. Please contact an administrator.`,
      });
      return;
    }

    employee.lastLoginAt = new Date();
    await employee.save();

    const token = jwt.sign(
      {
        id: employee._id,
        email: employee.email,
        role: employee.role,
        isEmployee: true,
      },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(200).json({
      success: true,
      token,
      data: {
        id: employee._id,
        employeeId: employee.employeeId,
        email: employee.email,
        name: employee.name,
        role: employee.role,
        permissions: employee.permissions,
        department: employee.department,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error?.message });
  }
};

// ── Get Current Employee Profile ──
export const getEmployeeMe = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.id || (req as any).user?._id;
    const employee = await Employee.findById(userId);
    if (!employee) {
      res.status(404).json({ success: false, message: "Employee profile not found" });
      return;
    }

    res.status(200).json({
      success: true,
      data: employee,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error?.message });
  }
};

// ── Admin: List Employees ──
export const listEmployees = async (_req: Request, res: Response): Promise<void> => {
  try {
    const employees = await Employee.find().select("-password").sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: employees });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error?.message });
  }
};

