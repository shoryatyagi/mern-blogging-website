import axios from "axios";

export const uploadImage = async (img) => {
  try {
    // Step 1: Get upload URL and signature from your server
    const { data } = await axios.get(
      import.meta.env.VITE_SERVER_DOMAIN + "/get-upload-url"
    );

    // Step 2: Prepare FormData with required fields
    const formData = new FormData();
    formData.append("file", img); // the image file itself
    formData.append("api_key", data.api_key);
    formData.append("timestamp", data.timestamp);
    formData.append("signature", data.signature);
    formData.append("upload_preset", data.upload_preset); // Optional, if using preset

    // Step 3: Upload to Cloudinary
    const cloudinaryUrl = `https://api.cloudinary.com/v1_1/${data.cloud_name}/upload`;

    const response = await axios.post(cloudinaryUrl, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });

    return response.data.secure_url; // Returns the uploaded image URL
  } catch (error) {
    console.error("Upload failed:", error);
    throw new Error("Image upload failed.");
  }
};
