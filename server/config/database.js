import mongoose from "mongoose";
import dotenv from "dotenv";

export default function connect() {
  mongoose
    .connect(process.env.DB_LOCATION, {
      autoIndex: true,
      useNewUrlParser: true,
      useUnifiedTopology: true,
    })
    .then(() => console.log("DB Connected Successfully"))
    .catch((error) => {
      console.log("DB Connection Failed");
      console.error(error);
      process.exit(1);
    });
}
