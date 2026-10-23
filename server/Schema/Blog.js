import mongoose, { Schema } from "mongoose";

const blogSchema = mongoose.Schema(
  {
    blog_id: {
      type: String,
      required: true,
      unique: true,
    },
    title: {
      type: String,
      required: true,
    },
    banner: {
      type: String,
      // required: true,
    },
    des: {
      type: String,
      maxlength: 200,
      // required: true
    },
    content: {
      type: [],
      // required: true
    },
    tags: {
      type: [String],
      // required: true
    },
    author: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "users",
    },
    activity: {
      total_likes: {
        type: Number,
        default: 0,
      },
      total_comments: {
        type: Number,
        default: 0,
      },
      total_reads: {
        type: Number,
        default: 0,
      },
      total_parent_comments: {
        type: Number,
        default: 0,
      },
    },
    comments: {
      type: [Schema.Types.ObjectId],
      ref: "comments",
    },
    draft: {
      type: Boolean,
      default: false,
    },
    // Changes only when the blog content is created or edited, not on reads/likes/comments.
    contentUpdatedAt: {
      type: Date,
    },
    activityUpdatedAt: {
      type: Date,
    },
  },
  {
    timestamps: {
      createdAt: "publishedAt",
    },
  },
);

// Create weighted text index for full-text search
// Title has highest relevance (5), description medium (3), tags low (1)
blogSchema.index(
  {
    title: "text",
    des: "text",
    tags: "text",
  },
  {
    weights: {
      title: 5,
      des: 3,
      tags: 1,
    },
    name: "blog_text_search",
  },
);

export default mongoose.model("blogs", blogSchema);
