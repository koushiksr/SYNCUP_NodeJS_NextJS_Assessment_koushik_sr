/**
 * models/Feed.js
 * Mongoose Feed schema — used by routes/feed.js
 */

const mongoose = require("mongoose");

const feedSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "title is required"],
      trim: true,
      maxlength: [200, "title must be ≤ 200 chars"],
    },
    content: {
      type: String,
      required: [true, "content is required"],
      trim: true,
    },
    category: {
      type: String,
      enum: [
        "motivation",
        "drill",
        "nutrition",
        "recovery",
        "strategy",
        "mindset",
        "tip",
        "update",
        "announcement",
      ],
      default: "motivation",
    },
    author: {
      type: String,
      default: "Coach",
      trim: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    pinned: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

feedSchema.index({ pinned: -1, createdAt: -1 });

module.exports = mongoose.models.Feed || mongoose.model("Feed", feedSchema);
