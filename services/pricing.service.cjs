const { CENTS_PER_DOLLAR } = require('../constants/index.cjs');
const Product = require('../models/Product.cjs');

class PricingCalculator {
  static getTieredUnitPrice(product, quantity) {
    quantity = Number(quantity) || 0;
    if (quantity <= 0) throw new Error('Quantity must be greater than 0');

    if (!product.priceTiers?.length) {
      return Number(product.price) || 0;
    }

    // Find the highest tier where quantity >= minQty (tiers assumed sorted ascending)
    let matchedTier = null;
    for (const tier of product.priceTiers) {
      if (quantity >= tier.minQty) {
        matchedTier = tier;
      } else {
        break;
      }
    }

    return matchedTier ? Number(matchedTier.unitPrice) : Number(product.price);
  }

  static getExtraCosts(product, sizeId, backTypeId, templatePrice) {
    const sizeObj =
      product.sizes?.find((s) => String(s._id) === String(sizeId)) || null;
    const backObj =
      product.backType?.find((b) => String(b._id) === String(backTypeId)) ||
      null;

    return {
      sizeExtra: parseFloat(sizeObj?.price || 0),
      backExtra: parseFloat(backObj?.price || 0),
      templateExtra: parseFloat(templatePrice || 0),
    };
  }

  static calculatePricesInCents(tieredUnitPrice, extras, quantity) {
    const { sizeExtra, backExtra, templateExtra } = extras;

    const tieredUnitPriceCents = Math.round(tieredUnitPrice * CENTS_PER_DOLLAR);
    const sizeExtraCents = Math.round(sizeExtra * CENTS_PER_DOLLAR);
    const backExtraCents = Math.round(backExtra * CENTS_PER_DOLLAR);
    const templateCents = Math.round(templateExtra * CENTS_PER_DOLLAR);

    const finalUnitPriceCents =
      tieredUnitPriceCents + sizeExtraCents + backExtraCents + templateCents;
    const totalCents = finalUnitPriceCents * Math.max(0, Number(quantity));

    return {
      tieredUnitPriceCents,
      sizeExtraCents,
      backExtraCents,
      templateCents,
      finalUnitPriceCents,
      totalCents,
    };
  }

  static calculateDiscounts(
    baseUnitPriceCents,
    tieredUnitPriceCents,
    totalCents,
    quantity
  ) {
    const unitDiscountCents = Math.max(
      0,
      baseUnitPriceCents - tieredUnitPriceCents
    );
    const unitDiscountPercent =
      baseUnitPriceCents > 0
        ? Number(((unitDiscountCents / baseUnitPriceCents) * 100).toFixed(2))
        : 0;

    const totalDiscountCents =
      unitDiscountCents * Math.max(0, Number(quantity));
    const totalBaseRefCents =
      baseUnitPriceCents * Math.max(0, Number(quantity));
    const discountPercentage =
      totalBaseRefCents > 0
        ? Number(((totalDiscountCents / totalBaseRefCents) * 100).toFixed(2))
        : 0;

    const percentSavedOfFinalTotal =
      totalCents > 0
        ? Number(
            (
              (totalDiscountCents / (totalCents + totalDiscountCents)) *
              100
            ).toFixed(2)
          )
        : 0;

    return {
      unitDiscountCents,
      unitDiscountPercent,
      totalDiscountCents,
      discountPercentage,
      percentSavedOfFinalTotal,
    };
  }

  static formatPricesToDollars(centsValues) {
    return {
      baseUnitPrice: (
        centsValues.baseUnitPriceCents / CENTS_PER_DOLLAR
      ).toFixed(2),
      matchedBaseUnitPrice: (
        centsValues.tieredUnitPriceCents / CENTS_PER_DOLLAR
      ).toFixed(2),
      unitPrice: (centsValues.finalUnitPriceCents / CENTS_PER_DOLLAR).toFixed(
        2
      ),
      total: (centsValues.totalCents / CENTS_PER_DOLLAR).toFixed(2),
    };
  }

  static async calculateWholesalePrice({
    productId,
    quantity = 1,
    sizeId = null,
    backTypeId = null,
    templatePrice = 0,
  }) {
    const product = await Product.findById(productId).lean();
    if (!product) throw new Error('Product not found');

    // Get base and tiered prices
    const baseUnitPrice = Number(product.price) || 0;
    const tieredUnitPrice = this.getTieredUnitPrice(product, quantity);

    // Get extra costs
    const extras = this.getExtraCosts(
      product,
      sizeId,
      backTypeId,
      templatePrice
    );

    // Calculate prices in cents
    const centsValues = this.calculatePricesInCents(
      tieredUnitPrice,
      extras,
      quantity
    );
    centsValues.baseUnitPriceCents = Math.round(
      baseUnitPrice * CENTS_PER_DOLLAR
    );

    // Calculate discounts
    const discounts = this.calculateDiscounts(
      centsValues.baseUnitPriceCents,
      centsValues.tieredUnitPriceCents,
      centsValues.totalCents,
      quantity
    );

    // Format to dollars
    const formattedPrices = this.formatPricesToDollars(centsValues);

    return {
      ...formattedPrices,
      ...discounts,
    };
  }
}

module.exports = { PricingCalculator };
