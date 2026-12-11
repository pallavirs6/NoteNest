import express from "express";
import mongoose from "mongoose";
import Note from "../models/Note.js";

const router = express.Router();

function cleanTags(tags) {
  if (Array.isArray(tags)) {
    return [...new Set(tags.map((tag) => String(tag).trim()).filter(Boolean))];
  }
  if (typeof tags === "string") {
    return [...new Set(tags.split(",").map((tag) => tag.trim()).filter(Boolean))];
  }
  return [];
}

router.get("/", async (_req, res) => {
  try {
    const notes = await Note.find().sort({ pinned: -1, updatedAt: -1 });
    res.json({ count: notes.length, data: notes });
  } catch {
    res.status(500).json({ message: "Could not load notes." });
  }
});

router.post("/", async (req, res) => {
  try {
    const title = String(req.body.title || "").trim();
    if (!title) return res.status(400).json({ message: "A note title is required." });

    const note = await Note.create({
      title,
      content: String(req.body.content || ""),
      tags: cleanTags(req.body.tags),
      colour: req.body.colour || "cream",
      pinned: Boolean(req.body.pinned)
    });
    req.app.get("io").emit("notes:changed", { action: "created", noteId: note._id });
    res.status(201).json({ message: "Note created.", data: note });
  } catch (error) {
    res.status(400).json({ message: error.message || "Could not create note." });
  }
});

router.put("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid note ID." });
    }
    const updates = {};
    if (req.body.title !== undefined) {
      updates.title = String(req.body.title).trim();
      if (!updates.title) return res.status(400).json({ message: "A note title is required." });
    }
    if (req.body.content !== undefined) updates.content = String(req.body.content);
    if (req.body.tags !== undefined) updates.tags = cleanTags(req.body.tags);
    if (req.body.colour !== undefined) updates.colour = req.body.colour;
    if (req.body.pinned !== undefined) updates.pinned = Boolean(req.body.pinned);

    const note = await Note.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true
    });
    if (!note) return res.status(404).json({ message: "Note not found." });
    req.app.get("io").emit("notes:changed", { action: "updated", noteId: note._id });
    res.json({ message: "Note updated.", data: note });
  } catch (error) {
    res.status(400).json({ message: error.message || "Could not update note." });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid note ID." });
    }
    const note = await Note.findByIdAndDelete(req.params.id);
    if (!note) return res.status(404).json({ message: "Note not found." });
    req.app.get("io").emit("notes:changed", { action: "deleted", noteId: req.params.id });
    res.json({ message: "Note deleted." });
  } catch {
    res.status(500).json({ message: "Could not delete note." });
  }
});

export default router;
