const { CENTS_PER_DOLLAR, DISCOUNT_TYPES } = require('../constants/index.cjs');
const Product = require('../models/Product.cjs');

class PricingCalculator {
  /**
   * Find the matching quantity range for a given quantity
   */
  static findMatchingQuantityRange(quantityRanges, quantity) {
    if (!quantityRanges?.length) return null;

    return quantityRanges.find(
      (range) => quantity >= range.minQuantity && quantity <= range.maxQuantity
    );
  }

  /**
   * Calculate the unit price after applying discount
   */
  static calculateDiscountedPrice(basePrice, discountPercent) {
    return basePrice - (basePrice * discountPercent) / 100;
  }

  /**
   * Get size object and validate
   */
  static getSizeObject(product, sizeId) {
    const sizeObj = product.sizes?.find((s) => String(s._id) === String(sizeId));
    if (!sizeObj) throw new Error('Size not found');
    return sizeObj;
  }

  /**
   * Main method to calculate wholesale price
   */
  static async calculateWholesalePrice({
    productId,
    quantity = 1,
    sizeId = null,
    backTypeId = null,
    templatePrice = 0,
    referralCode = null,
  }) {
    // Validate inputs
    quantity = Number(quantity);
    if (quantity <= 0) throw new Error('Quantity must be greater than 0');
    if (!sizeId) throw new Error('Size ID is required');

    // Fetch product
    const product = await Product.findById(productId).lean();
    if (!product) throw new Error('Product not found');

    // Get size and matched quantity range
    const sizeObj = this.getSizeObject(product, sizeId);
    const matchedRange = this.findMatchingQuantityRange(sizeObj.quantityRanges, quantity);

    if (!matchedRange) {
      throw new Error(`No quantity range found for quantity ${quantity}`);
    }

    // Calculate base and discounted prices
    const basePrice = sizeObj.price;
    const discountedPrice = this.calculateDiscountedPrice(basePrice, matchedRange.discountPercent);

    // Get extras
    const backObj = product.backType?.find((b) => String(b._id) === String(backTypeId));
    const backExtra = parseFloat(backObj?.price || 0);
    const templateExtra = parseFloat(templatePrice || 0);

    // Calculate in cents to avoid floating point errors
    const basePriceCents = Math.round(basePrice * CENTS_PER_DOLLAR);
    const discountedPriceCents = Math.round(discountedPrice * CENTS_PER_DOLLAR);
    const backExtraCents = Math.round(backExtra * CENTS_PER_DOLLAR);
    const templateCents = Math.round(templateExtra * CENTS_PER_DOLLAR);

    // Final calculations
    const unitDiscountCents = basePriceCents - discountedPriceCents;
    const finalUnitPriceCents = discountedPriceCents + backExtraCents;
    const subtotalCents = finalUnitPriceCents * quantity;
    const totalCents = subtotalCents + templateCents;

    // Calculate discount metrics
    const totalDiscountCents = unitDiscountCents * quantity;
    const totalWithoutDiscountCents = (basePriceCents + backExtraCents) * quantity + templateCents;

    // ✅ NEW — referral discount applied on top of wholesale price
    let referralDiscountCents = 0;
    let referralDiscountPercent = 0;
    let referralDiscountType = DISCOUNT_TYPES.PERCENTAGE;

    if (referralCode) {
      const ReferralCode = require('../models/ReferralCode.cjs');
      const referral = await ReferralCode.findOne({
        code: referralCode.toUpperCase(),
        isActive: true,
      });
      if (referral) {
        if (referral.discountType === DISCOUNT_TYPES.PERCENTAGE) {
          referralDiscountPercent = referral.discountValue;
          referralDiscountType = referral.discountType;
          referralDiscountCents = Math.round((totalCents * referralDiscountPercent) / 100);
        } else if (referral.discountType === DISCOUNT_TYPES.DOLLAR) {
          referralDiscountCents = Math.min(
            referral.discountValue * CENTS_PER_DOLLAR,
            totalCents  // discount can't exceed the total
          );
          referralDiscountType = referral.discountType;
          referralDiscountPercent = totalCents > 0
            ? Number(((referralDiscountCents / totalCents) * 100).toFixed(2))
            : 0;
        }
      }
    }

    return {
      // Prices
      baseUnitPrice: (basePriceCents / CENTS_PER_DOLLAR).toFixed(2),
      discountedUnitPrice: (discountedPriceCents / CENTS_PER_DOLLAR).toFixed(2),
      finalUnitPrice: (finalUnitPriceCents / CENTS_PER_DOLLAR).toFixed(2),
      subtotal: (subtotalCents / CENTS_PER_DOLLAR).toFixed(2),
      total: ((totalCents - referralDiscountCents) / CENTS_PER_DOLLAR).toFixed(2),

      // Discounts
      unitDiscount: (unitDiscountCents / CENTS_PER_DOLLAR).toFixed(2),
      totalDiscount: (totalDiscountCents / CENTS_PER_DOLLAR).toFixed(2),
      discountPercent: matchedRange.discountPercent,

      // Savings comparison
      totalWithoutDiscount: (totalWithoutDiscountCents / CENTS_PER_DOLLAR).toFixed(2),
      percentSaved: totalWithoutDiscountCents > 0
        ? Number(((totalDiscountCents / totalWithoutDiscountCents) * 100).toFixed(2))
        : 0,

      // Extras breakdown
      backTypePrice: backExtra.toFixed(2),
      templatePrice: templateExtra.toFixed(2),

      // Metadata
      quantity,
      quantityRange: `${matchedRange.minQuantity}-${matchedRange.maxQuantity}`,

      // ✅ NEW fields
      referralDiscountType: referralDiscountType ?? null,
      referralDiscountPercent,
      referralDiscountAmount: (referralDiscountCents / CENTS_PER_DOLLAR).toFixed(2),
    };
  }

  /**
   * Get available quantity ranges for a size
   */
  static async getQuantityRangesForSize(productId, sizeId) {
    const product = await Product.findById(productId).lean();
    if (!product) throw new Error('Product not found');

    const sizeObj = this.getSizeObject(product, sizeId);

    return sizeObj.quantityRanges.map((range) => ({
      minQuantity: range.minQuantity,
      maxQuantity: range.maxQuantity,
      basePrice: Number(range.basePrice).toFixed(2),
      discountPercent: range.discountPercent,
      finalPrice: this.calculateDiscountedPrice(range.basePrice, range.discountPercent).toFixed(2),
      savings: (range.basePrice * range.discountPercent / 100).toFixed(2),
    }));
  }
}

module.exports = { PricingCalculator };