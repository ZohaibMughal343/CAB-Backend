const Template = require('../models/Template.cjs');
const { ApiError } = require('../errors/ApiError.cjs');
const { imageServices } = require('../services/gallary.service.cjs');
const { cloudinaryServices } = require('../services/cloudinary.service.cjs');
const { Cloudinary } = require('../helpers/cloudinary.helpers.cjs');

const cloudinary = Cloudinary.getInstance();

// Create template
const createTemplate = async (req, res, next) => {
  const uploadData = { ...req.body };
  console.log(uploadData);

  // Validate file presence
  const requiredFields = [
    { key: 'name', message: 'Template name is required' },
    { key: 'category', message: 'Template category is required' },
    { key: 'template_price', message: 'Template price is required' },
    { key: 'tags', message: 'Template tags are required' },
  ];

  // Validate Body fields
  for (const field of requiredFields) {
    if (!uploadData[field.key]) {
      throw new ApiError(400, field.message);
    }
  }

  // Validate Image file
  if (!req.files?.image?.[0]?.buffer) {
    throw new ApiError(400, 'No image file provided');
  }

  // Validate JSON file
  if (!req.files?.json_file?.[0]?.buffer) {
    throw new ApiError(400, 'No JSON file provided');
  }
  // Validate Tags file
  let tagsArray = [];
  if (typeof uploadData.tags === 'string') {
    tagsArray = uploadData.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter((tag) => tag !== '');
  } else if (Array.isArray(uploadData.tags)) {
    tagsArray = uploadData.tags.filter((tag) => tag !== '');
  }

  // Upload to Cloudinary
  const imageResult = await imageServices.cloudinaryImageUpload(
    req.files.image[0].buffer
  );

  // Upload JSON file to Cloudinary
  const jsonResult = await cloudinaryServices.cloudinaryJsonUpload(
    req.files.json_file[0].buffer
  );

  const template = await Template.create({
    templateName: uploadData.name,
    templateJsonUrl: jsonResult.url,
    templateThumbnail: imageResult.url,
    templateCategoryId: uploadData.category,
    selectedPlan: uploadData.selected_plan,
    templateType: uploadData.template_type,
    ...(uploadData.template_price !== "undefined" ? {
      templatePrice: uploadData.template_price
    } : {}),
    templateTags: tagsArray,
    public_id: imageResult.public_id,
    userId: req.user._id,
  });

  res.status(201).json({
    success: true,
    message: 'Template created successfully',
    data: template,
  });
};

// Get all templates
const getAllTemplates = async (req, res, next) => {
  const templates = await Template.find({}).populate('userId', 'name email');

  res.status(200).json({
    success: true,
    count: templates.length,
    data: templates,
  });
};

// controllers/templateController.js or routes handler
const getAllTemplatesByTemplateType = async (req, res, next) => {
  try {
    // Parse and sanitize pagination
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit) || 12, 1);
    const skip = (page - 1) * limit;

    // Filters
    const templateType = req.query.templateType?.trim();
    const searchQuery = req.query.search?.trim();

    // Build filter object
    const filter = {};

    if (templateType) {
      filter.templateType = templateType;
    }

    // Add search if provided (searches in name OR tags)
    if (searchQuery) {
      filter.$or = [
        { templateName: { $regex: searchQuery, $options: "i" } },
        { templateTags: { $regex: searchQuery, $options: "i" } },
        { templateTags: { $in: [new RegExp(searchQuery, "i")] } }, // for array exact match fallback
      ];
    }

    // Count total matching documents
    const totalItems = await Template.countDocuments(filter);

    // Fetch templates with population
    const templates = await Template.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("userId", "name email _id")
      .lean(); // ← faster, returns plain JS objects

    const totalPages = Math.ceil(totalItems / limit);

    res.status(200).json({
      success: true,
      data: templates,
      pagination: {
        currentPage: page,
        totalPages,
        totalItems,
        itemsPerPage: limit,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    console.error("Error fetching templates:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch templates",
      error: error.message,
    });
  }
};


// Get single template
const getTemplateById = async (req, res, next) => {
  const template = await Template.findById(req.params.id).populate(
    'userId',
    'name email'
  );

  if (!template) {
    return res.status(404).json({
      success: false,
      message: 'Template not found',
    });
  }

  res.status(200).json({
    success: true,
    data: template,
  });
};

// Update template
const updateTemplate = async (req, res, next) => {
  const { id } = req.params;
  const updateData = { ...req.body };
  // Validate ID
  if (!id.match(/^[0-9a-fA-F]{24}$/)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid template ID',
    });
  }
  // Find existing template
  const template = await Template.findById(id);
  if (!template) {
    return res.status(404).json({
      success: false,
      message: 'Template not found',
    });
  }
  // Build update fields
  const updateFields = {};
  if (updateData.name) {
    updateFields.templateName = updateData.name;
  }
  if (updateData.category) {
    updateFields.templateCategoryId = updateData.category;
  }
  if (updateData.selected_plan) {
    updateFields.selectedPlan = updateData.selected_plan;
  }
  if (updateData.template_price) {
    if (updateData.selected_plan !== "premium") {
      updateFields.templatePrice = 0;
    } else {
      updateFields.templatePrice = parseFloat(updateData.template_price);
    }
  }
  if (updateData.template_type) {
    updateFields.templateType = updateData.template_type;
  }
  if (updateData.tags) {
    let tagsArray = [];
    if (typeof updateData.tags === 'string') {
      tagsArray = updateData.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter((tag) => tag !== '');
    } else if (Array.isArray(updateData.tags)) {
      tagsArray = updateData.tags.filter((tag) => tag !== '');
    }
    updateFields.templateTags = tagsArray;
  }

  // Handle JSON file update
  if (req.files && req.files.json_file && req.files.json_file[0].buffer) {
    const jsonResult = await cloudinaryServices.cloudinaryJsonUpload(
      req.files.json_file[0].buffer
    );
    updateFields.templateJsonUrl = jsonResult.url;
    updateFields.templateJsonPublicId = jsonResult.public_id;
    // Delete old JSON file from Cloudinary if it exists
    if (template.templateJsonPublicId) {
      await cloudinary.uploader.destroy(template.templateJsonPublicId, {
        resource_type: 'raw',
      });
    }
  }

  // Handle image update
  if (req.files && req.files.image && req.files.image[0].buffer) {
    const imageResult = await imageServices.cloudinaryImageUpload(
      req.files.image[0].buffer
    );
    updateFields.templateThumbnail = imageResult.url;
    updateFields.public_id = imageResult.public_id;
    // Delete old image from Cloudinary if it exists
    if (template.public_id) {
      await cloudinary.uploader.destroy(template.public_id);
    }
  }
  // Update template
  const updatedTemplate = await Template.findByIdAndUpdate(id, updateFields, {
    new: true,
    runValidators: true,
  });

  if (!updatedTemplate) {
    return res.status(404).json({
      success: false,
      message: 'Template not found',
    });
  }

  res.status(200).json({
    success: true,
    message: 'Template updated successfully',
    data: updatedTemplate,
  });
};
// Delete template
const deleteTemplate = async (req, res, next) => {
  const { id } = req.params;

  // Validate ID
  if (!id.match(/^[0-9a-fA-F]{24}$/)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid template ID',
    });
  }

  // Find template to get public_id
  const template = await Template.findById(id);
  if (!template) {
    return res.status(404).json({
      success: false,
      message: 'Template not found',
    });
  }

  // Delete image from Cloudinary if public_id exists
  if (template.public_id) {
    await cloudinary.uploader.destroy(template.public_id, (error, result) => {
      if (error) {
        console.error('Cloudinary image deletion error:', error);
      } else {
        console.log('Cloudinary image deleted:', result);
      }
    });
  }
  // Delete JSON file from Cloudinary if templateJsonPublicId exists
  if (template.templateJsonPublicId) {
    await cloudinary.uploader.destroy(
      template.templateJsonPublicId,
      { resource_type: 'raw' },
      (error, result) => {
        if (error) {
          console.error('Cloudinary JSON deletion error:', error);
        } else {
          console.log('Cloudinary JSON deleted:', result);
        }
      }
    );
  }
  // Delete template from MongoDB
  await Template.findByIdAndDelete(id);

  res.status(200).json({
    success: true,
    message: 'Template and associated image deleted successfully',
  });
};

module.exports = {
  createTemplate,
  getAllTemplates,
  getAllTemplatesByTemplateType,
  getTemplateById,
  updateTemplate,
  deleteTemplate,
};
