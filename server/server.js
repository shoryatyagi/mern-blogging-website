import express from "express";
import mongoose from "mongoose";
import "dotenv/config";
import bcrypt from "bcrypt";
import { nanoid } from "nanoid";
import jwt from "jsonwebtoken";
import { createHash, randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import cors from "cors";
import admin from "firebase-admin";
import { getAuth } from "firebase-admin/auth";
import { v2 as cloudinary } from "cloudinary";
import connectDB from "./config/database.js";

//schema below
import User from "./Schema/User.js";
import Blog from "./Schema/Blog.js";
import Notification from "./Schema/Notification.js";
import Comment from "./Schema/Comment.js";

const server = express();
let PORT = process.env.PORT || 3000;

// Initialize Firebase Admin using environment variables
const serviceAccount = {
  type: "service_account",
  project_id: process.env.FIREBASE_PROJECT_ID,
  private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
  private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
  client_email: process.env.FIREBASE_CLIENT_EMAIL,
  client_id: process.env.FIREBASE_CLIENT_ID,
  auth_uri: "https://accounts.google.com/o/oauth2/auth",
  token_uri: "https://oauth2.googleapis.com/token",
  auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
  client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${encodeURIComponent(process.env.FIREBASE_CLIENT_EMAIL || "")}`,
  universe_domain: "googleapis.com",
};

// Google authentication is optional; keep password auth available when Firebase
// credentials have not been configured.
const firebaseConfigured = Boolean(
  serviceAccount.project_id && serviceAccount.private_key && serviceAccount.client_email,
);
if (!admin.apps.length && firebaseConfigured) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

let emailRegex = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/; // regex for email
let passwordRegex = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{6,20}$/; // regex for password

server.use(express.json({ limit: "5mb" }));
server.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      process.env.FRONTEND_DOMAIN,
      ...(process.env.FRONTEND_DOMAINS || "").split(",").map((origin) => origin.trim()),
    ].filter(Boolean),
    credentials: true,
  }),
);

// Middleware to ensure database connection before each request (serverless-compatible)
server.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("Database connection error:", error.message);
    return res.status(500).json({ error: "Database connection failed" });
  }
});

//setting up s3 bucket

const verifyJWT = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const [scheme, token] = (authHeader || "").split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "No access token" });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(503).json({ error: "Authentication is not configured" });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err || !user?.id) {
      return res.status(403).json({ error: "Access token is invalid" });
    }
    req.user = user.id;
    next();
  });
};

const optionalJWT = (req, res, next) => {
  if (!req.headers.authorization) return next();
  return verifyJWT(req, res, next);
};

const formatDatatoSend = (user) => {
  const access_token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

  return {
    access_token,
    profile_img: user.personal_info.profile_img,
    username: user.personal_info.username,
    fullname: user.personal_info.fullname,
  };
};

// Small per-instance limiter for public/expensive endpoints. For multi-instance
// deployments, replace with a shared store (for example Redis).
const rateBuckets = new Map();
const rateLimit = ({ windowMs, max, key = (req) => req.ip }) => (req, res, next) => {
  const now = Date.now();
  const bucketKey = `${req.path}:${key(req)}`;
  let bucket = rateBuckets.get(bucketKey);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    rateBuckets.set(bucketKey, bucket);
  }
  bucket.count += 1;
  if (bucket.count > max) {
    res.set("Retry-After", String(Math.ceil((bucket.resetAt - now) / 1000)));
    return res.status(429).json({ error: "Too many requests. Please try again later." });
  }
  if (rateBuckets.size > 10000) {
    for (const [key, value] of rateBuckets) {
      if (value.resetAt <= now) rateBuckets.delete(key);
    }
  }
  next();
};

const isNonEmptyString = (value, maxLength = 10000) =>
  typeof value === "string" && value.trim().length > 0 && value.length <= maxLength;
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}[character]));

const createMailTransporter = () => {
  if (!process.env.MAIL_HOST || !process.env.MAIL_USER || !process.env.MAIL_PASS) {
    return null;
  }

  return nodemailer.createTransport({
    host: process.env.MAIL_HOST,
    port: 587,
    secure: false,
    auth: {
      user: process.env.MAIL_USER,
      pass: process.env.MAIL_PASS,
    },
  });
};
const mailTransporter = createMailTransporter();

const refreshBlogCommentCounts = async (blogId) => {
  const [totalComments, totalParentComments] = await Promise.all([
    Comment.countDocuments({ blog_id: blogId }),
    Comment.countDocuments({ blog_id: blogId, isReply: false }),
  ]);
  const activityUpdatedAt = new Date();
  await Blog.updateOne(
    { _id: blogId },
    {
      $set: {
        "activity.total_comments": totalComments,
        "activity.total_parent_comments": totalParentComments,
        activityUpdatedAt,
      },
    },
  );
  return { total_comments: totalComments, total_parent_comments: totalParentComments, activityUpdatedAt };
};

const normalizeHeaderLevels = (content) => {
  if (Array.isArray(content)) return content.map(normalizeHeaderLevels);
  if (!content || typeof content !== "object" || !Array.isArray(content.blocks)) return content;
  return {
    ...content,
    blocks: content.blocks.map((block) =>
      block?.type === "header"
        ? {
            ...block,
            data: {
              ...block.data,
              level: Math.max(2, Math.min(6, Number(block.data?.level) || 2)),
            },
          }
        : block,
    ),
  };
};

const generateUsername = async (email) => {
  let username = email.split("@")[0];

  let isUsernameExists = await User.exists({
    "personal_info.username": username,
  }).then((result) => result);

  isUsernameExists ? (username += nanoid().substring(0, 5)) : "";

  return username;
};

//upload image url route
cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.API_KEY,
  api_secret: process.env.API_SECRET,
});
server.get("/get-upload-url", verifyJWT, rateLimit({ windowMs: 60_000, max: 20, key: (req) => req.user }), (req, res) => {
  if (!process.env.CLOUD_NAME || !process.env.API_KEY || !process.env.API_SECRET || !process.env.UPLOAD_PRESET) {
    return res.status(503).json({ error: "Image uploads are not configured" });
  }
  const timestamp = Math.round(new Date().getTime() / 1000); // Timestamp in seconds
  const signature = cloudinary.utils.api_sign_request(
    {
      timestamp: timestamp,
      upload_preset: process.env.UPLOAD_PRESET,
    },
    process.env.API_SECRET,
  );

  const uploadUrlData = {
    cloud_name: process.env.CLOUD_NAME,
    api_key: process.env.API_KEY,
    timestamp: timestamp,
    signature: signature,
    upload_preset: process.env.UPLOAD_PRESET,
  };

  res.set("Cache-Control", "no-store");
  res.json(uploadUrlData);
});
server.post("/signup", rateLimit({ windowMs: 15 * 60_000, max: 10 }), async (req, res) => {
  let { fullname, email, password } = req.body;

  if (!isNonEmptyString(fullname, 100) || !isNonEmptyString(email, 254) || !isNonEmptyString(password, 128)) {
    return res.status(400).json({ error: "Full name, valid email, and password are required" });
  }

  //validating the data from frontend
  if (fullname.length < 3) {
    return res
      .status(403)
      .json({ error: "Fullname must be at least 3 letters long" });
  }
  if (!email.length) {
    return res.status(403).json({ error: "Enter Email" });
  }
  if (!emailRegex.test(email)) {
    return res.status(403).json({ error: "Email is Invalid" });
  }
  if (!passwordRegex.test(password)) {
    return res.status(403).json({
      error:
        "Password should be 6 to 20 characters long with 1 numeric, 1 lowercase and 1 uppercase letters",
    });
  }
  if (!process.env.JWT_SECRET) return res.status(503).json({ error: "Authentication is not configured" });
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const username = await generateUsername(normalizedEmail);
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      personal_info: { fullname: fullname.trim(), email: normalizedEmail, password: hashedPassword, username },
    });
    return res.status(200).json(formatDatatoSend(user));
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "Email or username already exists" });
    console.error("Signup failed:", err.message);
    return res.status(500).json({ error: "Could not create account" });
  }
});

server.post("/signin", rateLimit({ windowMs: 15 * 60_000, max: 20 }), (req, res) => {
  let { email, password } = req.body;

  if (!isNonEmptyString(email, 254) || !isNonEmptyString(password, 128)) {
    return res.status(400).json({ error: "Email and password are required" });
  }
  if (!process.env.JWT_SECRET) return res.status(503).json({ error: "Authentication is not configured" });

  User.findOne({ "personal_info.email": email.trim().toLowerCase() })
    .then((user) => {
      if (!user) {
        return res.status(403).json({ error: "Email not found" });
      }

      if (!user.google_auth) {
        bcrypt.compare(password, user.personal_info.password, (err, result) => {
          if (err) {
            return res
              .status(403)
              .json({ error: "Error occured while login please try again" });
          }
          if (!result) {
            return res.status(403).json({ error: "Incorrect password" });
          } else {
            return res.status(200).json(formatDatatoSend(user));
          }
        });
      } else {
        return res.status(403).json({
          error:
            "Account was created using Google. Try logging in with google.",
        });
      }
    })
    .catch((err) => {
      console.log(err.message);
      return res.status(500).json({ error: err.message });
    });
});

const passwordResetAcceptedMessage = "If an account exists for that email, a password reset link has been sent.";

server.post("/forgot-password", rateLimit({ windowMs: 15 * 60_000, max: 5 }), async (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!isNonEmptyString(email, 254) || !emailRegex.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address" });
  }
  if (!mailTransporter || !process.env.FRONTEND_DOMAIN) {
    return res.status(503).json({ error: "Password recovery email is not configured yet" });
  }

  try {
    const user = await User.findOne({ "personal_info.email": email });
    // Keep the response identical for unknown emails and Google-only accounts.
    if (!user || user.google_auth || !user.personal_info.password) {
      return res.status(200).json({ message: passwordResetAcceptedMessage });
    }

    const resetToken = randomBytes(32).toString("hex");
    user.personal_info.password_reset_token_hash = createHash("sha256").update(resetToken).digest("hex");
    user.personal_info.password_reset_expires_at = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    const resetUrl = `${process.env.FRONTEND_DOMAIN.replace(/\/$/, "")}/reset-password?token=${resetToken}`;
    try {
      await mailTransporter.sendMail({
        from: `Convey <${process.env.MAIL_USER}>`,
        to: email,
        subject: "Reset your password",
        text: `We received a request to reset your password. Open this link within one hour: ${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
        html: `
          <!doctype html>
          <html lang="en">
            <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Reset your password</title></head>
            <body style="margin:0;padding:32px 12px;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#171717;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e5;border-radius:16px;overflow:hidden;">
                <tr><td style="padding:28px 32px;border-bottom:1px solid #eeeeee;">
                  <div style="font-family:Georgia,serif;font-size:24px;font-weight:bold;color:#171717;">Convey</div>
                  <div style="margin-top:6px;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#737373;">Account security</div>
                </td></tr>
                <tr><td style="padding:32px;">
                  <p style="margin:0 0 10px;font-size:15px;color:#737373;">Hi ${escapeHtml(user.personal_info.fullname)},</p>
                  <h1 style="margin:0 0 14px;font-size:28px;line-height:1.25;color:#171717;">Reset your password</h1>
                  <p style="margin:0 0 26px;font-size:16px;line-height:1.65;color:#525252;">We received a request to reset the password for your account. Use the button below to choose a new one.</p>
                  <p style="margin:0 0 26px;"><a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:14px 24px;border-radius:999px;background:#171717;color:#ffffff;text-decoration:none;font-size:15px;font-weight:bold;">Reset password</a></p>
                  <p style="margin:0 0 10px;font-size:14px;line-height:1.6;color:#737373;">This link expires in one hour and can only be used once.</p>
                  <p style="margin:0;font-size:14px;line-height:1.6;color:#737373;">If you didn’t request a password reset, you can safely ignore this email.</p>
                  <hr style="margin:28px 0 18px;border:0;border-top:1px solid #eeeeee;">
                  <p style="margin:0;font-size:12px;line-height:1.6;color:#a3a3a3;">If the button doesn’t work, copy and paste this link into your browser:<br><a href="${escapeHtml(resetUrl)}" style="color:#525252;word-break:break-all;">${escapeHtml(resetUrl)}</a></p>
                </td></tr>
              </table>
              <p style="margin:18px auto 0;max-width:560px;text-align:center;font-size:12px;color:#a3a3a3;">Convey · Password reset request</p>
            </body>
          </html>
        `,
      });
    } catch (err) {
      user.personal_info.password_reset_token_hash = undefined;
      user.personal_info.password_reset_expires_at = undefined;
      await user.save();
      console.error("Password reset email request failed:", err.message);
      return res.status(502).json({ error: "Could not send password reset email. Please try again later." });
    }

    return res.status(200).json({ message: passwordResetAcceptedMessage });
  } catch (err) {
    console.error("Password reset request failed:", err.message);
    return res.status(500).json({ error: "Could not process password reset request" });
  }
});

server.post("/reset-password", rateLimit({ windowMs: 15 * 60_000, max: 10 }), async (req, res) => {
  const { token, password } = req.body || {};
  if (!isNonEmptyString(token, 128) || !isNonEmptyString(password, 128)) {
    return res.status(400).json({ error: "A valid reset link and new password are required" });
  }
  if (!passwordRegex.test(password)) {
    return res.status(400).json({ error: "Password must be 6 to 20 characters with a number, lowercase letter, and uppercase letter" });
  }

  try {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      "personal_info.password_reset_token_hash": tokenHash,
      "personal_info.password_reset_expires_at": { $gt: new Date() },
    });
    if (!user) return res.status(400).json({ error: "This reset link is invalid or has expired. Request a new one." });

    user.personal_info.password = await bcrypt.hash(password, 10);
    user.personal_info.password_reset_token_hash = undefined;
    user.personal_info.password_reset_expires_at = undefined;
    await user.save();
    return res.status(200).json({ message: "Password reset successfully. You can now sign in." });
  } catch (err) {
    console.error("Password reset failed:", err.message);
    return res.status(500).json({ error: "Could not reset password" });
  }
});

server.post("/google-auth", rateLimit({ windowMs: 60_000, max: 10 }), async (req, res) => {
  const { access_token } = req.body;

  if (!firebaseConfigured) {
    return res.status(503).json({ error: "Google authentication is not configured" });
  }
  if (!process.env.JWT_SECRET) return res.status(503).json({ error: "Authentication is not configured" });

  try {
    const decodedUser = await getAuth().verifyIdToken(access_token);
    const { email, name, picture } = decodedUser;

    let user = await User.findOne({ "personal_info.email": email }).select(
      "personal_info.fullname personal_info.username personal_info.profile_img google_auth",
    );

    if (user && !user.google_auth) {
      return res.status(403).json({
        error:
          "This email was signed up without Google. Please log in with a password.",
      });
    }

    if (!user) {
      const username = await generateUsername(email);
      const newUser = new User({
        personal_info: {
          fullname: name,
          email,
          username,
          // profile_img: picture.replace("s96-c", "s384-c"),
        },
        google_auth: true,
      });

      user = await newUser.save();
    }

    return res.status(200).json(formatDatatoSend(user));
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error: "Failed to authenticate with Google. Please try again.",
    });
  }
});

server.post("/change-password", verifyJWT, (req, res) => {
  let { currentPassword, newPassword } = req.body;

  if (
    !passwordRegex.test(currentPassword) ||
    !passwordRegex.test(newPassword)
  ) {
    return res.status(403).json({
      error:
        "Password should be 6 to 20 characters long with 1 numeric, 1 lowercase and 1 uppercase letters",
    });
  }

  User.findOne({ _id: req.user })
    .then((user) => {
      if (user.google_auth) {
        return res.status(403).json({
          error:
            "You can't change account password because you signed in through google",
        });
      }

      bcrypt.compare(
        currentPassword,
        user.personal_info.password,
        (err, result) => {
          if (err) {
            return res.status(500).json({
              error:
                "Some error occured while changing the password, Please try again later",
            });
          }

          if (!result) {
            return res
              .status(403)
              .json({ error: "Incorrect current password" });
          }

          bcrypt.hash(newPassword, 10, (err, hashed_password) => {
            User.findOneAndUpdate(
              { _id: req.user },
              { "personal_info.password": hashed_password },
            )
              .then((u) => {
                return res.status(200).json({ status: "Password Changed" });
              })
              .catch((err) => {
                return res.status(500).json({
                  error:
                    "Some error occured while saving new password, please try again later",
                });
              });
          });
        },
      );
    })
    .catch((err) => {
      console.log(err);
      res.status(500).json({ error: "User not found" });
    });
});

server.post("/latest-blogs", (req, res) => {
  let { page } = req.body;
  let maxLimit = 5;
  page = Number.isInteger(page) && page > 0 ? Math.min(page, 100000) : 1;

  Blog.find({ draft: false })
    .populate(
      "author",
      "personal_info.profile_img personal_info.username personal_info.fullname -_id",
    )
    .sort({ publishedAt: -1 })
    .select("blog_id title des banner activity tags publishedAt -_id")
    .skip((page - 1) * maxLimit)
    .limit(maxLimit)
    .then((blogs) => {
      return res.status(200).json({ blogs });
    })
    .catch((err) => {
      return res.status(500).json({ error: err.message });
    });
});

server.post("/all-latest-blogs-count", (req, res) => {
  Blog.countDocuments({ draft: false })
    .then((count) => {
      return res.status(200).json({ totalDocs: count });
    })
    .catch((err) => {
      console.log(err.message);
      return res.status(500).json({ error: err.message });
    });
});

server.get("/trending-blogs", async (req, res) => {
  try {
    // Only blogs from the last 24 hours are eligible for trending
    const last24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const blogs = await Blog.aggregate([
      {
        $match: {
          draft: false,
          publishedAt: { $gte: last24Hours },
        },
      },
      {
        $addFields: {
          trendingScore: {
            $add: [
              { $ifNull: ["$activity.total_likes", 0] },
              { $multiply: [{ $ifNull: ["$activity.total_comments", 0] }, 2] },
            ],
          },
        },
      },
      { $sort: { trendingScore: -1, publishedAt: -1 } },
      { $limit: 8 },
      {
        $lookup: {
          from: "users",
          localField: "author",
          foreignField: "_id",
          as: "author",
        },
      },
      { $unwind: "$author" },
      {
        $project: {
          blog_id: 1,
          title: 1,
          publishedAt: 1,
          trendingScore: 1,
          "author.personal_info.profile_img": 1,
          "author.personal_info.username": 1,
          "author.personal_info.fullname": 1,
        },
      },
    ]);

    return res.status(200).json({ blogs });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

server.post("/search-blogs", (req, res) => {
  let { tag, query, author, page, limit, eliminate_blog } = req.body;

  if ((tag !== undefined && typeof tag !== "string") || (query !== undefined && (typeof query !== "string" || query.length > 200)) || (author !== undefined && typeof author !== "string")) {
    return res.status(400).json({ error: "Invalid search parameters" });
  }

  let findQuery;
  let sortQuery = { publishedAt: -1 };
  let selectFields = "blog_id title des banner activity tags publishedAt -_id";

  if (tag) {
    findQuery = { tags: tag, draft: false, blog_id: { $ne: eliminate_blog } };
  } else if (query) {
    // Use weighted full-text search for better relevance
    findQuery = {
      $text: { $search: query },
      draft: false,
    };
    selectFields = {
      blog_id: 1,
      title: 1,
      des: 1,
      banner: 1,
      activity: 1,
      tags: 1,
      publishedAt: 1,
      score: { $meta: "textScore" },
    };
    sortQuery = { score: { $meta: "textScore" }, publishedAt: -1 };
  } else if (author) {
    findQuery = { author, draft: false };
  }

  let maxLimit = Number.isInteger(limit) ? Math.max(1, Math.min(limit, 20)) : 2;
  let safePage = Number.isInteger(page) && page > 0 ? Math.min(page, 100000) : 1;

  if (!findQuery) return res.status(400).json({ error: "A tag, query, or author is required" });

  Blog.find(
    findQuery,
    typeof selectFields === "object" ? selectFields : undefined,
  )
    .populate(
      "author",
      "personal_info.profile_img personal_info.username personal_info.fullname -_id",
    )
    .sort(sortQuery)
    .select(typeof selectFields === "string" ? selectFields : undefined)
    .skip((safePage - 1) * maxLimit)
    .limit(maxLimit)
    .then((blogs) => {
      return res.status(200).json({ blogs });
    })
    .catch((err) => {
      return res.status(500).json({ error: err.message });
    });
});

server.post("/search-blogs-count", (req, res) => {
  let { tag, author, query } = req.body;

  if ((tag !== undefined && typeof tag !== "string") || (query !== undefined && (typeof query !== "string" || query.length > 200)) || (author !== undefined && typeof author !== "string")) {
    return res.status(400).json({ error: "Invalid search parameters" });
  }

  let findQuery;

  if (tag) {
    findQuery = { tags: tag, draft: false };
  } else if (query) {
    // Use full-text search for counting as well
    findQuery = { $text: { $search: query }, draft: false };
  } else if (author) {
    findQuery = { author, draft: false };
  }

  if (!findQuery) return res.status(400).json({ error: "A tag, query, or author is required" });
  Blog.countDocuments(findQuery)
    .then((count) => {
      return res.status(200).json({ totalDocs: count });
    })
    .catch((err) => {
      console.log(err.message);
      return res.status(500).json({ error: err.message });
    });
});

server.post("/search-users", (req, res) => {
  let { query } = req.body;

  if (typeof query !== "string" || query.length > 100) {
    return res.status(400).json({ error: "A search term under 100 characters is required" });
  }

  User.find({ "personal_info.username": new RegExp(escapeRegExp(query), "i") })
    .limit(50)
    .select(
      "personal_info.fullname personal_info.username personal_info.profile_img -_id",
    )
    .then((users) => {
      return res.status(200).json({ users });
    })
    .catch((err) => {
      return res.status(500).json({ error: err.message });
    });
});

server.post("/get-profile", (req, res) => {
  let { username } = req.body;

  if (!isNonEmptyString(username, 50)) return res.status(400).json({ error: "Username is required" });

  User.findOne({ "personal_info.username": username })
    .select("-personal_info.password -google_auth -updatedAt -blogs")
    .then((user) => {
      if (!user) return res.status(404).json({ error: "User not found" });
      return res.status(200).json(user);
    })
    .catch((err) => {
      console.log(err);
      return res.status(500).json({ error: err.message });
    });
});

server.post("/update-profile-img", verifyJWT, (req, res) => {
  let { url } = req.body;

  if (!isNonEmptyString(url, 2048)) return res.status(400).json({ error: "A valid profile image URL is required" });
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:") throw new Error("HTTPS required");
  } catch {
    return res.status(400).json({ error: "Profile image must be an HTTPS URL" });
  }

  User.findOneAndUpdate({ _id: req.user }, { "personal_info.profile_img": url })
    .then(() => {
      return res.status(200).json({ profile_img: url });
    })
    .catch((err) => {
      return res.status(500).json({ error: err.message });
    });
});

server.post("/update-profile", verifyJWT, (req, res) => {
  let { username, bio, social_links } = req.body;

  let bioLimit = 150;

  if (!isNonEmptyString(username, 30) || typeof bio !== "string" || !social_links || typeof social_links !== "object" || Array.isArray(social_links)) {
    return res.status(400).json({ error: "Invalid profile details" });
  }

  if (username.length < 3) {
    return res
      .status(403)
      .json({ error: "Username should be at least 3 letters long" });
  }

  if (bio.length > bioLimit) {
    return res
      .status(403)
      .json({ error: `Bio  should not be more than ${bioLimit} characters` });
  }

  let socialLinksArr = Object.keys(social_links);
  const allowedSocialLinks = new Set(["youtube", "instagram", "facebook", "twitter", "github", "website"]);
  if (socialLinksArr.some((key) => !allowedSocialLinks.has(key) || typeof social_links[key] !== "string" || social_links[key].length > 2048)) {
    return res.status(400).json({ error: "Invalid social links" });
  }

  try {
    for (let i = 0; i < socialLinksArr.length; i++) {
      if (social_links[socialLinksArr[i]].length) {
        let hostname = new URL(social_links[socialLinksArr[i]]).hostname;

        const host = hostname.toLowerCase();
        const allowedDomains = {
          youtube: ["youtube.com", "youtu.be"], instagram: ["instagram.com"],
          facebook: ["facebook.com", "fb.com"], twitter: ["twitter.com", "x.com"], github: ["github.com"],
        }[socialLinksArr[i]];
        if (new URL(social_links[socialLinksArr[i]]).protocol !== "https:" ||
          (allowedDomains && !allowedDomains.some((domain) => host === domain || host.endsWith(`.${domain}`)))) {
          return res.status(403).json({
            error: `${socialLinksArr[i]} link is invalid. Please enter a valid link`,
          });
        }
      }
    }
  } catch (err) {
    return res.status(500).json({
      error: "You must provide full social links with http(s) included",
    });
  }

  let updateObj = {
    "personal_info.username": username,
    "personal_info.bio": bio,
    social_links,
  };

  User.findOneAndUpdate({ _id: req.user }, updateObj, {
    runValidators: true,
  })
    .then(() => {
      return res.status(200).json({ username });
    })
    .catch((err) => {
      if (err.code == 11000) {
        return res.status(500).json({ error: "Username is already taken" });
      }
      return res.status(500).json({ error: err.message });
    });
});

server.post("/create-blog", verifyJWT, async (req, res) => {
  try {
    const { title, des = "", banner = "", tags = [], content = {}, draft = false, id } = req.body;
    if (!isNonEmptyString(title, 200)) return res.status(400).json({ error: "A title under 200 characters is required" });
    if (typeof draft !== "boolean") return res.status(400).json({ error: "Draft must be a boolean" });
    if (typeof des !== "string" || des.length > 200 || !Array.isArray(tags) || tags.length > 10 || tags.some((tag) => typeof tag !== "string" || tag.length > 50)) {
      return res.status(400).json({ error: "Description or tags are invalid" });
    }
    if (!draft && (!des.trim() || !isNonEmptyString(banner, 2048) || !Array.isArray(content.blocks) || !content.blocks.length || !tags.length)) {
      return res.status(400).json({ error: "Published blogs need a description, banner, content, and at least one tag" });
    }
    const safeContent = normalizeHeaderLevels(content);
    const normalizedTags = tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean);
    if (id) {
      if (!isNonEmptyString(id, 200)) return res.status(400).json({ error: "Invalid blog id" });
      const existing = await Blog.findOne({ blog_id: id, author: req.user });
      if (!existing) return res.status(404).json({ error: "Blog not found" });
      const wasDraft = existing.draft;
      Object.assign(existing, {
        title: title.trim(),
        des,
        banner,
        content: safeContent,
        tags: normalizedTags,
        draft,
        contentUpdatedAt: new Date(),
        activityUpdatedAt: new Date(),
      });
      await existing.save();
      if (wasDraft !== draft) await User.updateOne({ _id: req.user }, { $inc: { "account_info.total_posts": draft ? -1 : 1 } });
      return res.status(200).json({ id: existing.blog_id });
    }
    const blog_id = title.trim().replace(/[^a-zA-Z0-9]/g, " ").replace(/\s+/g, "-").trim() + nanoid();
    const blog = await Blog.create({ title: title.trim(), des, banner, content: safeContent, tags: normalizedTags, author: req.user, blog_id, draft, contentUpdatedAt: new Date(), activityUpdatedAt: new Date() });
    await User.updateOne({ _id: req.user }, { $inc: { "account_info.total_posts": draft ? 0 : 1 }, $addToSet: { blogs: blog._id } });
    return res.status(200).json({ id: blog.blog_id });
  } catch (err) {
    console.error("Blog save failed:", err.message);
    return res.status(err.code === 11000 ? 409 : 500).json({ error: err.code === 11000 ? "Blog id already exists" : "Could not save blog" });
  }
});

server.post("/get-blog", optionalJWT, async (req, res) => {
  const { blog_id, mode } = req.body;
  if (!isNonEmptyString(blog_id, 200)) return res.status(400).json({ error: "Blog id is required" });
  try {
    const blog = await Blog.findOne({ blog_id }).populate("author", "personal_info.profile_img personal_info.username personal_info.fullname");
    if (!blog) return res.status(404).json({ error: "Blog not found" });
    if (blog.draft && (!req.user || String(blog.author._id) !== String(req.user))) {
      return res.status(404).json({ error: "Blog not found" });
    }
    if (mode === "edit" && (!req.user || String(blog.author._id) !== String(req.user))) {
      return res.status(403).json({ error: "You cannot edit this blog" });
    }
    if (mode !== "edit" && !blog.draft) {
      await Promise.all([
        Blog.updateOne({ _id: blog._id, draft: false }, { $inc: { "activity.total_reads": 1 } }),
        User.updateOne({ _id: blog.author._id }, { $inc: { "account_info.total_reads": 1 } }),
      ]);
      blog.activity.total_reads += 1;
    }
    return res.status(200).json({ blog });
  } catch (err) {
    return res.status(500).json({ error: "Could not load blog" });
  }
});

server.post("/blog-version", async (req, res) => {
  const { blog_id } = req.body || {};
  if (!isNonEmptyString(blog_id, 200)) return res.status(400).json({ error: "Blog id is required" });
  try {
    const blog = await Blog.findOne({ blog_id, draft: false })
      .select("contentUpdatedAt publishedAt activityUpdatedAt activity.total_likes activity.total_comments activity.total_parent_comments")
      .lean();
    if (!blog) return res.status(404).json({ error: "Blog not found" });
    res.set("Cache-Control", "no-store");
    const contentVersion = blog.contentUpdatedAt || blog.publishedAt;
    const activityVersion = blog.activityUpdatedAt
      ? new Date(blog.activityUpdatedAt).toISOString()
      : [blog.activity?.total_likes || 0, blog.activity?.total_comments || 0, blog.activity?.total_parent_comments || 0].join("-");
    return res.status(200).json({
      version: `${contentVersion ? new Date(contentVersion).toISOString() : "unknown"}:${activityVersion}`,
    });
  } catch (err) {
    return res.status(500).json({ error: "Could not check blog version" });
  }
});

server.post("/like-blog", verifyJWT, async (req, res) => {
  const { _id, islikedByUser } = req.body;
  if (!mongoose.isValidObjectId(_id) || typeof islikedByUser !== "boolean") return res.status(400).json({ error: "Invalid like request" });
  try {
    const blog = await Blog.findById(_id).select("author draft");
    if (!blog || blog.draft) return res.status(404).json({ error: "Blog not found" });
    const likeFilter = { type: "like", user: req.user, blog: blog._id };
    if (islikedByUser) {
      await Notification.findOneAndDelete(likeFilter);
    } else {
      try {
        await Notification.create({ ...likeFilter, notification_for: blog.author });
      } catch (err) {
        if (err.code !== 11000) throw err;
      }
    }
    const [likedByUser, totalLikes] = await Promise.all([
      Notification.exists(likeFilter),
      Notification.countDocuments({ type: "like", blog: blog._id }),
    ]);
    const activityUpdatedAt = new Date();
    await Blog.updateOne(
      { _id: blog._id },
      { $set: { "activity.total_likes": totalLikes, activityUpdatedAt } },
    );
    return res.status(200).json({
      liked_by_user: Boolean(likedByUser),
      total_likes: totalLikes,
      activityUpdatedAt,
    });
  } catch (err) {
    return res.status(500).json({ error: "Could not update like" });
  }
});

server.post("/isliked-by-user", verifyJWT, (req, res) => {
  let user_id = req.user;

  let { _id } = req.body;

  Notification.exists({ user: user_id, type: "like", blog: _id })
    .then((result) => {
      return res.status(200).json({ result });
    })
    .catch((err) => {
      return res.status(500).json({ error: err.message });
    });
});

server.post("/add-comment", verifyJWT, rateLimit({ windowMs: 60_000, max: 30, key: (req) => req.user }), async (req, res) => {
  const { _id, comment, replying_to } = req.body;
  if (!mongoose.isValidObjectId(_id) || !isNonEmptyString(comment, 5000)) {
    return res.status(400).json({ error: "A valid blog and non-empty comment under 5000 characters are required" });
  }
  try {
    const blog = await Blog.findById(_id).select("author draft");
    if (!blog || blog.draft) return res.status(404).json({ error: "Blog not found" });
    let parentComment;
    if (replying_to) {
      parentComment = await Comment.findOne({ _id: replying_to, blog_id: _id });
      if (!parentComment) return res.status(404).json({ error: "Parent comment not found" });
    }
    const commentDoc = await Comment.create({
      blog_id: blog._id,
      blog_author: blog.author,
      comment: comment.trim(),
      commented_by: req.user,
      ...(parentComment ? { parent: parentComment._id, isReply: true } : {}),
    });
    await Promise.all([
      Blog.updateOne({ _id: blog._id }, {
        $addToSet: { comments: commentDoc._id },
        $inc: { "activity.total_comments": 1, "activity.total_parent_comments": parentComment ? 0 : 1 },
        $set: { activityUpdatedAt: new Date() },
      }),
      parentComment ? Comment.updateOne({ _id: parentComment._id }, { $addToSet: { children: commentDoc._id } }) : Promise.resolve(),
      Notification.create({
        type: parentComment ? "reply" : "comment",
        blog: blog._id,
        notification_for: parentComment ? parentComment.commented_by : blog.author,
        user: req.user,
        comment: commentDoc._id,
        ...(parentComment ? { replied_on_comment: parentComment._id } : {}),
      }),
    ]);
    const activity = await refreshBlogCommentCounts(blog._id);
    return res.status(200).json({ comment: commentDoc.comment, commentedAt: commentDoc.commentedAt, _id: commentDoc._id, user_id: req.user, children: commentDoc.children, activity });
  } catch (err) {
    console.error("Comment creation failed:", err.message);
    return res.status(500).json({ error: "Could not add comment" });
  }
});

server.post("/get-blog-comments", (req, res) => {
  let { blog_id, skip } = req.body;

  let maxLimit = 5;
  if (!mongoose.isValidObjectId(blog_id) || !Number.isInteger(skip) || skip < 0 || skip > 100000) {
    return res.status(400).json({ error: "Invalid comment pagination" });
  }
  Comment.find({ blog_id, isReply: false })
    .populate(
      "commented_by",
      "personal_info.username personal_info.fullname personal_info.profile_img",
    )
    .skip(skip)
    .limit(maxLimit)
    .sort({
      commentedAt: -1,
    })
    .then((comment) => {
      return res.status(200).json(comment);
    })
    .catch((err) => {
      console.log(err.message);
      return res.status(500).json({ error: err.message });
    });
});

server.post("/get-replies", (req, res) => {
  let { _id, skip } = req.body;

  let maxLimit = 5;
  if (!mongoose.isValidObjectId(_id) || !Number.isInteger(skip) || skip < 0 || skip > 100000) {
    return res.status(400).json({ error: "Invalid reply pagination" });
  }

  Comment.findOne({ _id })
    .populate({
      path: "children",
      options: {
        limit: maxLimit,
        skip: skip,
        sort: { commentedAt: -1 },
      },
      populate: {
        path: "commented_by",
        select:
          "personal_info.profile_img personal_info.fullname personal_info.username",
      },
      select: "-blog_id -updatedAt",
    })
    .select("children")
    .then((doc) => {
      if (!doc) return res.status(404).json({ error: "Comment not found" });
      return res.status(200).json({ replies: doc.children });
    })
    .catch((err) => {
      return res.status(500).json({ error: err.message });
    });
});

server.post("/delete-comment", verifyJWT, async (req, res) => {
  const { _id } = req.body;
  if (!mongoose.isValidObjectId(_id)) return res.status(400).json({ error: "Invalid comment id" });
  try {
    const comment = await Comment.findById(_id);
    if (!comment) return res.status(404).json({ error: "Comment not found" });
    const blog = await Blog.findById(comment.blog_id).select("author");
    if (!blog || (String(req.user) !== String(comment.commented_by) && String(req.user) !== String(blog.author))) {
      return res.status(403).json({ error: "You cannot delete this comment" });
    }
    const ids = [comment._id];
    for (let i = 0; i < ids.length; i += 1) {
      const children = await Comment.find({ parent: ids[i] }).select("_id").lean();
      ids.push(...children.map((child) => child._id));
    }
    const removedComments = await Comment.find({ _id: { $in: ids } }).select("_id parent").lean();
    const removedIds = removedComments.map((item) => item._id);
    const parentCount = removedComments.filter((item) => !item.parent).length;
    await Promise.all([
      Comment.deleteMany({ _id: { $in: removedIds } }),
      Notification.deleteMany({ $or: [{ comment: { $in: removedIds } }, { reply: { $in: removedIds } }, { replied_on_comment: { $in: removedIds } }] }),
      Blog.updateOne({ _id: comment.blog_id }, {
        $pull: { comments: { $in: removedIds } },
        $inc: { "activity.total_comments": -removedIds.length, "activity.total_parent_comments": -parentCount },
        $set: { activityUpdatedAt: new Date() },
      }),
      comment.parent ? Comment.updateOne({ _id: comment.parent }, { $pull: { children: { $in: removedIds } } }) : Promise.resolve(),
    ]);
    const activity = await refreshBlogCommentCounts(comment.blog_id);
    return res.status(200).json({ status: "done", activity });
  } catch (err) {
    console.error("Comment deletion failed:", err.message);
    return res.status(500).json({ error: "Could not delete comment" });
  }
});

server.get("/new-notification", verifyJWT, (req, res) => {
  let user_id = req.user;

  Notification.exists({
    notification_for: user_id,
    seen: false,
    user: { $ne: user_id },
  })
    .then((result) => {
      if (result) {
        return res.status(200).json({ new_notification_available: true });
      } else {
        return res.status(200).json({ new_notification_available: false });
      }
    })
    .catch((err) => {
      console.log(err.message);
      return res.status(500).json({ error: err.message });
    });
});

server.post("/notifications", verifyJWT, (req, res) => {
  let user_id = req.user;

  let { page, filter, deletedDocCount } = req.body;

  let maxLimit = 10;

  let findQuery = { notification_for: user_id, user: { $ne: user_id } };

  let skipDocs = (page - 1) * maxLimit;

  if (filter != "all") {
    findQuery.type = filter;
  }

  if (deletedDocCount) {
    skipDocs -= deletedDocCount;
  }

  Notification.find(findQuery)
    .skip(skipDocs)
    .limit(maxLimit)
    .populate("blog", "title blog_id")
    .populate(
      "user",
      "personal_info.fullname personal_info.username personal_info.profile_img",
    )
    .populate("comment", "comment")
    .populate("replied_on_comment", "comment")
    .populate("reply", "comment")
    .sort({ createdAt: -1 })
    .select("createdAt type seen reply")
    .then((notifications) => {
      Notification.updateMany(findQuery, { seen: true })
        .skip(skipDocs)
        .limit(maxLimit)
        .then(() => console.log("notification seen"));

      return res.status(200).json({ notifications });
    })
    .catch((err) => {
      console.log(err.message);
      return res.status(500).json({ error: err.message });
    });
});

server.post("/all-notifications-count", verifyJWT, (req, res) => {
  let user_id = req.user;

  let { filter } = req.body;

  let findQuery = { notification_for: user_id, user: { $ne: user_id } };

  if (filter != "all") {
    findQuery.type = filter;
  }

  Notification.countDocuments(findQuery)
    .then((count) => {
      return res.status(200).json({ totalDocs: count });
    })
    .catch((err) => {
      return res.status(500).json({ error: err.message });
    });
});

server.post("/user-written-blogs", verifyJWT, (req, res) => {
  let user_id = req.user;

  let { page, draft, query, deletedDocCount } = req.body;

  let maxLimit = 5;
  let skipDocs = (page - 1) * maxLimit;

  if (deletedDocCount) {
    skipDocs -= deletedDocCount;
  }

  if (typeof query !== "string" || query.length > 100 || typeof draft !== "boolean") {
    return res.status(400).json({ error: "Invalid blog search" });
  }
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  Blog.find({ author: user_id, draft, title: new RegExp(escapeRegExp(query), "i") })
    .skip(Math.max(0, (safePage - 1) * maxLimit - Math.min(Number(deletedDocCount) || 0, 1000)))
    .limit(maxLimit)
    .sort({ publishedAt: -1 })
    .select("title banner publishedAt blog_id activity des draft -_id")
    .then((blogs) => {
      return res.status(200).json({ blogs });
    })
    .catch((err) => {
      return res.status(500).json({ error: err.message });
    });
});

server.post("/user-written-blogs-count", verifyJWT, (req, res) => {
  let user_id = req.user;

  let { draft, query } = req.body;

  if (typeof query !== "string" || query.length > 100 || typeof draft !== "boolean") {
    return res.status(400).json({ error: "Invalid blog search" });
  }
  Blog.countDocuments({ author: user_id, draft, title: new RegExp(escapeRegExp(query), "i") })
    .then((count) => {
      return res.status(200).json({ totalDocs: count });
    })
    .catch((err) => {
      console.log(err.message);
      return res.status(500).json({ error: err.message });
    });
});

server.post("/delete-blog", verifyJWT, async (req, res) => {
  const { blog_id } = req.body;
  if (!isNonEmptyString(blog_id, 200)) return res.status(400).json({ error: "Blog id is required" });
  try {
    const blog = await Blog.findOneAndDelete({ blog_id, author: req.user });
    if (!blog) return res.status(404).json({ error: "Blog not found" });
    await Promise.all([
      Notification.deleteMany({ blog: blog._id }),
      Comment.deleteMany({ blog_id: blog._id }),
      User.updateOne({ _id: req.user }, {
        $pull: { blogs: blog._id },
        $inc: { "account_info.total_posts": blog.draft ? 0 : -1 },
      }),
    ]);
    return res.status(200).json({ status: "done" });
  } catch (err) {
    console.error("Blog deletion cleanup failed:", err.message);
    return res.status(500).json({ error: "Blog deletion could not be completed" });
  }
});

// AI Content Generation endpoint
server.post("/ai-generate-content", verifyJWT, rateLimit({ windowMs: 60 * 60_000, max: 10, key: (req) => req.user }), async (req, res) => {
  const { prompt } = req.body;

  if (!isNonEmptyString(prompt, 4000)) {
    return res.status(400).json({ error: "Prompt is required and must be under 4000 characters" });
  }

  try {
    const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

    if (!GEMINI_API_KEY) {
      return res.status(500).json({
        error: "AI service is not configured. Add GEMINI_API_KEY to the backend environment.",
      });
    }

    const input = `Write high-quality, engaging blog content based on this prompt: "${prompt}".

Formatting rules:
1. Use Markdown headings from "# " through "##### " only. They map to Editor.js H2 through H6 respectively; never generate an H1.
2. Use heading levels in a clear hierarchy and avoid excessive headings.
3. Write regular paragraphs as plain text WITHOUT any special formatting
4. Separate different paragraphs with a blank line
5. Use "- " for bullet point lists when listing items
6. Do NOT use bold (**text**) for headings - use Markdown # headings instead
7. Most of your content should be regular paragraphs, not headings

Write informative, well-structured content in a conversational, professional tone.`;

    const geminiResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": GEMINI_API_KEY,
      },
      body: JSON.stringify({
        model: process.env.GEMINI_MODEL || "gemini-3.1-flash-lite",
        input,
        system_instruction: "You are a professional blog content writer.",
        generation_config: { max_output_tokens: 2000 },
      }),
    });

    if (!geminiResponse.ok) {
      const errorBody = await geminiResponse.text();
      console.error("Gemini API error:", geminiResponse.status, errorBody);
      return res.status(geminiResponse.status === 429 ? 429 : 502).json({
        error: geminiResponse.status === 429
          ? "AI service rate limit reached. Please try again later."
          : "AI content generation failed. Please try again later.",
      });
    }

    const interaction = await geminiResponse.json();
    const generatedContent = (interaction.steps || [])
      .filter((step) => step.type === "model_output")
      .flatMap((step) => step.content || [])
      .filter((item) => item.type === "text" && typeof item.text === "string")
      .map((item) => item.text)
      .join("");

    if (!generatedContent) {
      throw new Error("No content generated");
    }

    return res.status(200).json({ content: generatedContent });
  } catch (err) {
    console.error("AI generation error:", err);
    return res.status(500).json({
      error: "Failed to generate content with AI",
    });
  }
});

// Health check endpoint for Vercel
server.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

// Only start the server if not in serverless environment
if (process.env.VERCEL !== "1") {
  server.listen(PORT, () => {
    console.log("listening on port -->" + PORT);
  });
}

// Export for Vercel serverless
export default server;
