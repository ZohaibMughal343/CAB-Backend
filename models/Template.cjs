const mongoose = require('mongoose');
const valid = require('validator');
const { ObjectId } = mongoose.Schema.Types;

const templateSchema = mongoose.Schema(
  {
    templateCategoryId: {
      type: ObjectId,
      ref: 'TemplateCategory',
      required: true,
    },
    templateName: {
      type: String,
      required: true,
    },
    templateJsonUrl: {
      type: String, // Store Cloudinary JSON URL
    },
    templateJsonPublicId: {
      type: String, // Store JSON public_id
    },
    templateThumbnail: {
      type: String,
      required: true,
    },
    selectedPlan: {
      type: String,
      required: true,
    },
    templatePrice: {
      type: Number,
      required: false,
    },
    templateType: {
      type: String,
      enum: ['circle', 'square', 'triangle', 'unkown'],
      required: true,
    },
    templateTags: {
      type: Array,
      required: true,
    },
    public_id: {
      type: String, // Store Cloudinary public_id for deletion
    },
    userId: {
      type: ObjectId,
      ref: 'Admin',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

const Template = mongoose.model('Template', templateSchema);
module.exports = Template;
