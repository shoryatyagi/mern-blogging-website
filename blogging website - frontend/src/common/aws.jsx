import axios from "axios";

export const uploadImage = async (img, accessToken) => {
  try {
    if (!import.meta.env.VITE_SERVER_DOMAIN) {
      throw new Error(
        "Server domain not configured. Please check your .env file."
      );
    }

    // Get Cloudinary upload configuration from server
    const { data } = await axios.get(
      import.meta.env.VITE_SERVER_DOMAIN + "/get-upload-url",
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    if (!data || !data.cloud_name) {
      throw new Error("Failed to get upload configuration from server");
    }

    // Upload to Cloudinary
    const formData = new FormData();
    formData.append("file", img);
    formData.append("api_key", data.api_key);
    formData.append("timestamp", data.timestamp);
    formData.append("signature", data.signature);
    formData.append("upload_preset", data.upload_preset);

    const cloudinaryUrl = `https://api.cloudinary.com/v1_1/${data.cloud_name}/image/upload`;

    const response = await axios.post(cloudinaryUrl, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });

    return response.data.secure_url; // Return the uploaded image URL
  } catch (error) {
    console.error("Upload error:", error);
    throw new Error(
      error.response?.data?.error?.message ||
        error.message ||
        "Failed to upload image"
    );
  }
};
