const mongoose = require("mongoose");
const valid = require("validator");

const fontSchema = new mongoose.Schema({
  font_name: {
    type: String,
    required: [true, "Font name is required"],
    trim: true,
  },
  font: {
    type: String,
    required: [true, "Font file is required"],
  },
  font_file: {
    type: String,
    required: [true, "Font file is required"],
    validate: {
      validator: function (v) {
        return v && /\.ttf$/i.test(v); // check filename
      },
      message: "Only .ttf font files are allowed",
    },
  },
  font_tags: {
    type: Array,
    required: true,
  },
  public_id: {
    type: String, // Store Cloudinary public_id for deletion
  },
});
const Font = mongoose.model("Font", fontSchema);
module.exports = Font;
