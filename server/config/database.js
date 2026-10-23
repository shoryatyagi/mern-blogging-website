import mongoose from "mongoose";

// Cached connection for serverless environments (Vercel)
let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

const connectDB = async () => {
  if (cached.conn) {
    console.log("Using existing database connection");
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      family: 4, // Use IPv4, skip trying IPv6
      tls: true,
      tlsAllowInvalidCertificates: false,
    };

    cached.promise = mongoose.connect(process.env.DB_LOCATION, opts);
  }

  try {
    cached.conn = await cached.promise;
    console.log("Database connected successfully for serverless");
    return cached.conn;
  } catch (error) {
    cached.promise = null;
    console.error("Database connection failed:", error.message);
    throw error;
  }
};

export default connectDB;
