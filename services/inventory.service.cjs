const Product = require('../models/Product.cjs');
const { ApiError } = require('../errors/ApiError.cjs');

async function validateStock(lines) {
  if (!lines || lines.length === 0) return;

  for (const { productId, quantity } of lines) {
    const product = await Product.findById(productId).lean();
    if (!product) {
      throw new ApiError(400, `Invalid product ID: ${productId}`);
    }
    const available = Number(product.stock ?? 0);
    if (available < quantity) {
      const name = product.title || product.canvas_shape || 'Product';
      throw new ApiError(
        400,
        `Insufficient stock for "${name}". Requested: ${quantity}, available: ${available}.`
      );
    }
  }
}

async function validateStockForOrder(order) {
  if (!order.cart || !Array.isArray(order.cart)) return;

  for (const item of order.cart) {
    const productId = item.productId;
    const quantity = Number(item.orderQuantity ?? 0);
    if (!productId || quantity <= 0) continue;

    const product = await Product.findById(productId).lean();
    if (!product) {
      throw new ApiError(400, `Invalid product ID: ${productId}`);
    }
    const available = Number(product.stock ?? 0);
    if (available < quantity) {
      const name = product.title || product.canvas_shape || 'Product';
      throw new ApiError(
        400,
        `Insufficient stock for "${name}". Requested: ${quantity}, available: ${available}.`
      );
    }
  }
}

async function deductStockForOrder(order) {
  if (!order.cart || !Array.isArray(order.cart)) return;

  for (const item of order.cart) {
    const productId = item.productId;
    const qty = Math.max(0, Number(item.orderQuantity ?? 0));
    if (!productId || qty === 0) continue;

    const updated = await Product.findOneAndUpdate(
      { _id: productId, stock: { $gte: qty } },
      { $inc: { stock: -qty } },
      { new: true }
    );

    if (!updated) {
      console.error(
        `[Inventory] Stock deduction failed: product ${productId}, requested ${qty}. Possible oversell.`
      );
    }
  }
}

module.exports = {
  validateStock,
  validateStockForOrder,
  deductStockForOrder,
};
