import mongoose from "mongoose";

const noteSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    content: { type: String, default: "" },
    tags: { type: [String], default: [] },
    colour: {
      type: String,
      enum: ["cream", "pink", "blue", "green", "purple", "yellow"],
      default: "cream"
    },
    pinned: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export default mongoose.model("Note", noteSchema);
