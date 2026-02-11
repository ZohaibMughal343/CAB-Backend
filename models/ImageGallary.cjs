const mongoose = require("mongoose");
const valid = require("validator");
const imageGallarySchema = new mongoose.Schema({
  image_name: {
    type: String,
    required: true,
  },
  image: {
    type: String,
    required: true,
    validate: [valid.isURL, "wrong url"],
  },
  image_tags: {
    type: Array,
    required: true,
  },
  public_id: {
    type: String, // Store Cloudinary public_id for deletion
  },
});
const ImageGallary = mongoose.model("ImageGallary", imageGallarySchema);
module.exports = ImageGallary;
