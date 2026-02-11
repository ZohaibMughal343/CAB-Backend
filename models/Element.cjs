const mongoose = require("mongoose");
const valid = require("validator");
const { ObjectId } = mongoose.Schema.Types;

const elementSchema = new mongoose.Schema({
  elementCategoryId: {
    type: ObjectId,
    ref: "ElementCategory",
    required: true,
  },
  element_name: {
    type: String,
    required: true,
  },
  element: {
    type: String,
    required: true,
  },
  element_file: {
    type: String,
    required: [true, "element is required"],
    validate: {
      validator: function (value) {
        return valid.isURL(value) && value.toLowerCase().endsWith(".svg");
      },
      message: "Element must be a valid SVG image URL",
    },
  },
  element_tags: {
    type: Array,
    required: true,
  },
  public_id: {
    type: String, // Store Cloudinary public_id for deletion
  },
});

const Element = mongoose.model("Element", elementSchema);
module.exports = Element;
