const { cloudinaryServices } = require('./cloudinary.service.cjs');

/**
 * Get order line items with productId and quantity (for inventory checks).
 * Uses orderedItems (parcel data), then cart, then single productId + cart qty.
 * @param {Object} orderItems - Raw order payload (cart, orderedItems, productId)
 * @returns {Array<{ productId: string, quantity: number }>}
 */
function getOrderLines(orderItems) {
  const lines = [];

  if (Array.isArray(orderItems.orderedItems)) {
    for (const item of orderItems.orderedItems) {
      const productId = item.productId;
      const qty = Number(item.quantity ?? item.orderQuantity ?? 0);
      if (productId && qty > 0) lines.push({ productId, quantity: qty });
    }
  }

  if (lines.length > 0) return lines;

  if (Array.isArray(orderItems.cart)) {
    for (const item of orderItems.cart) {
      const productId = item.productId;
      const qty = Number(item.orderQuantity ?? 0);
      if (productId && qty > 0) lines.push({ productId, quantity: qty });
    }
  }

  // Single-product order: productId at top level and quantity from first cart item
  if (
    lines.length === 0 &&
    orderItems.productId &&
    Array.isArray(orderItems.cart) &&
    orderItems.cart[0]
  ) {
    const qty = Number(orderItems.cart[0].orderQuantity ?? 0);
    if (qty > 0) lines.push({ productId: orderItems.productId, quantity: qty });
  }

  return lines;
}

const cloudinaryImageUpload = async (imageBuffer) => {
  try {
    const result = await cloudinaryServices.cloudinaryImageUpload(imageBuffer);
    return {
      url: result.secure_url,
      public_id: result.public_id,
    };
  } catch (error) {
    throw new Error('Error uploading image: ' + error.message);
  }
};

const cloudinaryImageDelete = async (public_id) => {
  const deletionResult =
    await cloudinaryServices.cloudinaryImageDelete(public_id);
  return deletionResult;
};

module.exports = {
  cloudinaryImageUpload,
  cloudinaryImageDelete,
  getOrderLines,
};
