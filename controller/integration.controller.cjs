const Integration = require('../models/IntegrationKey.cjs');

const createApiKey = async (req, res, next) => {
  try {
    const { apiKeyName, apiKeyUrl, apiKeyType } = req.body;

    // Basic validation (optional, better with a validator lib)
    if (!apiKeyName || !apiKeyUrl || !apiKeyType) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    // Optional: Prevent duplicate entry
    const existing = await Integration.findOne({
      apiKeyName: apiKeyName.trim(),
      apiKeyUrl: apiKeyUrl,
      apiKeyType: apiKeyType,
    });

    if (existing) {
      return res
        .status(409)
        .json({ error: 'API key for this provider already exists.' });
    }

    // Create new API key entry
    const newKey = new Integration({
      apiKeyName: apiKeyName.trim(),
      apiKeyUrl: apiKeyUrl.trim(),
      apiKeyType: apiKeyType.trim(),
    });

    await newKey.save();

    return res.status(201).json({
      message: 'API key created successfully.',
      data: {
        id: newKey._id,
        apiKeyName: newKey.apiKeyName,
        apiKeyUrl: newKey.apiKeyUrl,
        apiKeyType: newKey.apiKeyType,
        createdAt: newKey.createdAt,
        updatedAt: newKey.updatedAt,
      },
    });
  } catch (error) {
    console.error('Error creating API key:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};

const getAllApiKeys = async (req, res, next) => {
  try {
    const keys = await Integration.find().sort({ createdAt: -1 });

    // Optionally hide sensitive fields like `apiKeyValue`
    const sanitizedKeys = keys.map((key) => ({
      id: key._id,
      apiKeyName: key.apiKeyName,
      apiKeyUrl: key.apiKeyUrl,
      apiKeyType: key.apiKeyType,
      createdAt: key.createdAt,
      updatedAt: key.updatedAt,
    }));

    return res.status(200).json({
      success: true,
      message: 'Integration API keys fetched successfully.',
      result: sanitizedKeys,
    });
  } catch (error) {
    console.error('Error fetching API keys:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};

const updateApiKey = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { apiKeyName, apiKeyUrl, apiKeyType } = req.body;

    // Validate ID format
    if (!id || id.length !== 24) {
      return res.status(400).json({ error: 'Invalid or missing ID' });
    }

    // Find the integration key
    const existingKey = await Integration.findById(id);
    if (!existingKey) {
      return res.status(404).json({ error: 'API key not found' });
    }

    // Update fields if provided
    if (apiKeyName) existingKey.apiKeyName = apiKeyName.trim();
    if (apiKeyUrl) existingKey.apiKeyUrl = apiKeyUrl.trim();
    if (apiKeyType) existingKey.apiKeyType = apiKeyType;

    // Save the updated document
    const updatedKey = await existingKey.save();

    return res.status(200).json({
      message: 'API key updated successfully',
      data: {
        id: updatedKey._id,
        apiKeyName: updatedKey.apiKeyName,
        apiKeyUrl: updatedKey.apiKeyUrl,
        apiKeyType: updatedKey.apiKeyType,
        updatedAt: updatedKey.updatedAt,
      },
    });
  } catch (error) {
    console.error('Error updating API key:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};

const deleteApiKey = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if the ID is valid
    if (!id || id.length !== 24) {
      return res.status(400).json({ error: 'Invalid or missing ID' });
    }

    const deletedKey = await Integration.findByIdAndDelete(id);

    if (!deletedKey) {
      return res.status(404).json({ error: 'API key not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'API key deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting API key:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};

module.exports = { createApiKey, getAllApiKeys, updateApiKey, deleteApiKey };
