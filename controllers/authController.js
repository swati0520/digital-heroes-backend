
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

// Register User
export const register = async (req, res, next) => {
  try {
    const name = req.body.name?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const { password, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required",
      });
    }

    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters",
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      phone,
      role: "customer",
    });

    res.status(201).json({
      success: true,
      message: "Registration successful",
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    next(error);
  }
};

// Login User
export const login = async (req, res, next) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const { password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({ email }).select("+password");

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isValidPassword = await bcrypt.compare(
      password,
      user.password
    );

    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    user.lastLogin = new Date();
    await user.save();

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Logout User
// Logout User
export const logout = async (req, res, next) => {
  try {
    const token = req.headers.authorization.split(" ")[1];

    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { tokenBlacklist: token },
    });

    res.status(200).json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    next(error);
  }
};

export const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user || !user.isActive) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, phone, address } = req.body;
    const updates = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
        return res.status(400).json({ success: false, message: "Name must be a non-empty string of at most 100 characters" });
      }
      updates.name = name.trim();
    }
    if (phone !== undefined) {
      if (typeof phone !== "string" || phone.trim().length > 40) {
        return res.status(400).json({ success: false, message: "Phone must be a string of at most 40 characters" });
      }
      updates.phone = phone.trim();
    }
    if (address !== undefined) {
      const addressFields = ["street", "city", "state", "postalCode", "country"];
      if (!address || typeof address !== "object" || Array.isArray(address) ||
          Object.keys(address).some((field) => !addressFields.includes(field)) ||
          Object.values(address).some((value) => typeof value !== "string" || value.length > 200)) {
        return res.status(400).json({ success: false, message: "Address contains invalid fields or values" });
      }
      updates.address = Object.fromEntries(Object.entries(address).map(([key, value]) => [key, value.trim()]));
    }
    if (!Object.keys(updates).length) {
      return res.status(400).json({ success: false, message: "Provide name, phone, or address to update" });
    }

    const user = await User.findById(req.user._id);
    if (!user || !user.isActive) return res.status(404).json({ success: false, message: "User not found" });
    if (updates.name !== undefined) user.name = updates.name;
    if (updates.phone !== undefined) user.phone = updates.phone;
    if (updates.address !== undefined) user.address = { ...user.address.toObject?.(), ...updates.address };
    await user.save();
    res.status(200).json({ success: true, data: user });
  } catch (error) { next(error); }
};
