const easypost = require("../lib/shipper.cjs");
const asyncRetry = require("async-retry");

// ──────────────────────────────────────────────────────────────
// Error Wrapper: Convert EasyPost errors to standardized format
// ──────────────────────────────────────────────────────────────
function wrapEasyPostError(error, context = "") {
    const wrappedError = new Error(
        context ? `${context}: ${error.message || error.toString()}` : error.message || error.toString()
    );
    wrappedError.type = 'easypost';
    wrappedError.code = error.code || error.statusCode || 'UNKNOWN';
    wrappedError.originalError = error;

    // Preserve EasyPost-specific error details
    if (error.errors) {
        wrappedError.errors = error.errors;
    }
    if (error.param) {
        wrappedError.param = error.param;
    }

    return wrappedError;
}

// ──────────────────────────────────────────────────────────────
// Helper: Deep trim & nullify empty strings
// ──────────────────────────────────────────────────────────────
const sanitizeAddress = (addr) => {
    if (!addr || typeof addr !== "object") return addr;

    return Object.entries(addr).reduce((acc, [key, value]) => {
        if (typeof value === "string") {
            const trimmed = value.trim();
            acc[key] = trimmed === "" ? undefined : trimmed;
        } else {
            acc[key] = value;
        }
        return acc;
    }, {});
};

// ──────────────────────────────────────────────────────────────
// Helper: Validate required address fields
// ──────────────────────────────────────────────────────────────
function validateAddressFields(address, addressType = "address") {
    const required = ['street1', 'city', 'state', 'zip', 'country'];
    const missing = required.filter(field => !address || !address[field]);

    if (missing.length > 0) {
        throw new Error(
            `${addressType} is missing required fields: ${missing.join(', ')}`
        );
    }

    // Validate zip code format (basic check)
    if (address.zip && !/^\d{5}(-\d{4})?$/.test(address.zip) && address.country === 'US') {
        console.warn(`Warning: ${addressType} zip code format may be invalid: ${address.zip}`);
    }

    return true;
}

// ──────────────────────────────────────────────────────────────
// Helper: Validate parcel dimensions and weight
// ──────────────────────────────────────────────────────────────
function validateParcel(parcel) {
    if (!parcel || typeof parcel !== 'object') {
        throw new Error('Parcel must be a non-null object');
    }

    const weight = parseFloat(parcel.weight);
    if (isNaN(weight) || weight <= 0) {
        throw new Error('Parcel weight must be a positive number (in ounces)');
    }

    // EasyPost minimum weight is 0.1 oz
    if (weight < 0.1) {
        throw new Error('Parcel weight must be at least 0.1 ounces');
    }

    // EasyPost maximum weight is 150 lbs (2400 oz) for most carriers
    if (weight > 2400) {
        throw new Error('Parcel weight exceeds maximum of 150 lbs (2400 oz)');
    }

    // Validate dimensions if provided
    const length = parcel.length ? parseFloat(parcel.length) : null;
    const width = parcel.width ? parseFloat(parcel.width) : null;
    const height = parcel.height ? parseFloat(parcel.height) : null;

    if (length !== null && (isNaN(length) || length <= 0)) {
        throw new Error('Parcel length must be a positive number (in inches)');
    }
    if (width !== null && (isNaN(width) || width <= 0)) {
        throw new Error('Parcel width must be a positive number (in inches)');
    }
    if (height !== null && (isNaN(height) || height <= 0)) {
        throw new Error('Parcel height must be a positive number (in inches)');
    }

    // EasyPost maximum dimension is 108 inches
    const maxDimension = 108;
    if (length && length > maxDimension) {
        throw new Error(`Parcel length (${length}") exceeds maximum of ${maxDimension}"`);
    }
    if (width && width > maxDimension) {
        throw new Error(`Parcel width (${width}") exceeds maximum of ${maxDimension}"`);
    }
    if (height && height > maxDimension) {
        throw new Error(`Parcel height (${height}") exceeds maximum of ${maxDimension}"`);
    }

    return true;
}

// ──────────────────────────────────────────────────────────────
// Helper: Map item size/qty to package + auto weight
// ──────────────────────────────────────────────────────────────
const UNIT_WEIGHT_OZ = 0.31; // per button
const PACKAGE_RULES = [
    {
        name: 'Padded 9x6 (1.00")',
        sizeSet: [1.00],
        minQty: 1,
        maxQty: 100,
        dimensions: {
            length: 9,
            width: 6,
            height: 1,
            weight: null
        },
    },
    {
        name: 'Padded 9x6 (1.25")',
        sizeSet: [1.25],
        minQty: 1,
        maxQty: 100,
        dimensions: {
            length: 9,
            width: 6,
            height: 1,
            weight: null
        },
    },
    {
        name: 'Padded 9x6 (2.25")',
        sizeSet: [2.25],
        minQty: 1,
        maxQty: 50,
        dimensions: {
            length: 9,
            width: 6,
            height: 1,
            weight: null
        },
    },
    {
        name: 'Padded 9x6 (2.50")',
        sizeSet: [2.50],
        minQty: 1,
        maxQty: 40,
        dimensions: {
            length: 9,
            width: 6,
            height: 1,
            weight: null
        },
    },
    {
        name: 'Padded 9x6 (3.00")',
        sizeSet: [3.00],
        minQty: 1,
        maxQty: 40,
        dimensions: {
            length: 9,
            width: 6,
            height: 1,
            weight: null
        },
    },
    // {
    //     name: 'Padded 9x6 (2.25"–2.5")',
    //     sizeSet: [2.25, 2.5],
    //     minQty: 1,
    //     maxQty: 50,
    //     dimensions: {
    //         length: 9,
    //         width: 6,
    //         height: 1,
    //         weight: null
    //     },
    // },
    {
        name: 'Padded 12x8 (1.00")',
        sizeSet: [1.00],
        minQty: 1,
        maxQty: 400,
        dimensions: {
            length: 12,
            width: 8,
            height: 2,
            weight: null
        },
    },
    {
        name: 'Padded 12x8 (1.25")',
        sizeSet: [1.25],
        minQty: 1,
        maxQty: 400,
        dimensions: {
            length: 12,
            width: 8,
            height: 2,
            weight: null
        },
    },
    {
        name: 'Padded 12x8 (2.25")',
        sizeSet: [2.25],
        minQty: 1,
        maxQty: 100,
        dimensions: {
            length: 12,
            width: 8,
            height: 2,
            weight: null
        },
    },
    {
        name: 'Padded 12x8 (2.50")',
        sizeSet: [2.50],
        minQty: 1,
        maxQty: 100,
        dimensions: {
            length: 12,
            width: 8,
            height: 2,
            weight: null
        },
    },
    {
        name: 'Padded 12x8 (3.00")',
        sizeSet: [3.00],
        minQty: 1,
        maxQty: 100,
        dimensions: {
            length: 12,
            width: 8,
            height: 2,
            weight: null
        },
    },
    {
        name: 'Box 6x6x6 (1.00")',
        sizeSet: [1.00],
        minQty: 1,
        maxQty: 1000,
        dimensions: {
            length: 6,
            width: 6,
            height: 6,
            weight: null
        },
    },
    {
        name: 'Box 6x6x6 (1.25")',
        sizeSet: [1.25],
        minQty: 1,
        maxQty: 1000,
        dimensions: {
            length: 6,
            width: 6,
            height: 6,
            weight: null
        },
    },
    {
        name: 'Box 6x6x6 (2.25")',
        sizeSet: [2.25],
        minQty: 1,
        maxQty: 150,
        dimensions: {
            length: 6,
            width: 6,
            height: 6,
            weight: null
        },
    },
    {
        name: 'Box 6x6x6 (2.50")',
        sizeSet: [2.50],
        minQty: 1,
        maxQty: 150,
        dimensions: {
            length: 6,
            width: 6,
            height: 6,
            weight: null
        },
    },
    {
        name: 'Box 6x6x6 (3.00")',
        sizeSet: [3.00],
        minQty: 1,
        maxQty: 150,
        dimensions: {
            length: 6,
            width: 6,
            height: 6,
            weight: null
        },
    },
    {
        name: 'Box 12x6x8 (1.00")',
        sizeSet: [1.00],
        minQty: 1,
        maxQty: 5000,
        dimensions: {
            length: 12,
            width: 6,
            height: 8,
            weight: null
        },
    },
    {
        name: 'Box 12x6x8 (1.25")',
        sizeSet: [1.25],
        minQty: 1,
        maxQty: 5000,
        dimensions: {
            length: 12,
            width: 6,
            height: 8,
            weight: null
        },
    },
    {
        name: 'Box 12x6x8 (2.25")',
        sizeSet: [2.25],
        minQty: 1,
        maxQty: 1500,
        dimensions: {
            length: 12,
            width: 6,
            height: 8,
            weight: null
        },
    },
    {
        name: 'Box 12x6x8 (2.50")',
        sizeSet: [2.50],
        minQty: 1,
        maxQty: 1000,
        dimensions: {
            length: 12,
            width: 6,
            height: 8,
            weight: null
        },
    },
    {
        name: 'Box 12x6x8 (3.00")',
        sizeSet: [3.00],
        minQty: 1,
        maxQty: 400,
        dimensions: {
            length: 12,
            width: 6,
            height: 8,
            weight: null
        },
    },
    {
        name: 'Box 12x12x7 (1.00")',
        sizeSet: [1.00],
        minQty: 1,
        maxQty: 10000,
        dimensions: {
            length: 12,
            width: 12,
            height: 7,
            weight: null
        },
    },
    {
        name: 'Box 12x12x7 (1.25")',
        sizeSet: [1.25],
        minQty: 1,
        maxQty: 10000,
        dimensions: {
            length: 12,
            width: 12,
            height: 7,
            weight: null
        },
    },
    {
        name: 'Box 12x12x7 (2.25")',
        sizeSet: [2.25],
        minQty: 1,
        maxQty: 2500,
        dimensions: {
            length: 12,
            width: 12,
            height: 7,
            weight: null
        },
    },
    {
        name: 'Box 12x12x7 (2.50")',
        sizeSet: [2.50],
        minQty: 1,
        maxQty: 2500,
        dimensions: {
            length: 12,
            width: 12,
            height: 7,
            weight: null
        },
    },
    {
        name: 'Box 12x12x7 (3.00")',
        sizeSet: [3.00],
        minQty: 1,
        maxQty: 1500,
        dimensions: {
            length: 12,
            width: 12,
            height: 7,
            weight: null
        },
    },
];

const normalizeSize = (raw) => {
    if (raw === null || raw === undefined) {
        throw new Error('Item size is required');
    }

    // Convert to string and do initial cleanup
    let str = String(raw).trim();

    // Remove common unit suffixes (case insensitive)
    str = str
        .replace(/\s*(inch(es)?|in|"|mm|cm)$/i, '')
        .trim();

    // Replace multiple spaces with single space
    str = str.replace(/\s+/g, ' ');

    let value;

    // Try to parse mixed number: "2 1/2" or "2-1/2"
    const mixedPattern = /^(\d+)\s*[- ]\s*(\d+)\/(\d+)$/;
    const mixedMatch = str.match(mixedPattern);

    if (mixedMatch) {
        const whole = Number(mixedMatch[1]);
        const numerator = Number(mixedMatch[2]);
        const denominator = Number(mixedMatch[3]);
        value = whole + numerator / denominator;
    }
    // Try fraction only: "3/4" or "7/8"
    else if (str.includes('/')) {
        const parts = str.split('/');
        if (parts.length === 2) {
            const numerator = Number(parts[0].trim());
            const denominator = Number(parts[1].trim());
            if (denominator !== 0) {
                value = numerator / denominator;
            }
        }
    }

    // If not matched as fraction → try normal number
    if (value === undefined) {
        // remove any remaining non-numeric junk at the end
        const cleaned = str.replace(/[^0-9.]/g, '');
        value = parseFloat(cleaned);
    }

    // Final validation
    if (isNaN(value) || value <= 0) {
        throw new Error(`Invalid item size: "${raw}"`);
    }

    // Return with 2 decimal places
    return parseFloat(value.toFixed(2));
};

const normalizeQuantity = (raw) => {
    const qty = Number(raw);
    if (!Number.isFinite(qty) || qty <= 0) {
        throw new Error('Quantity must be a positive number');
    }
    return Math.round(qty);
};

function pickBestPackageRule({ size, quantity }) {
    const normSize = normalizeSize(size);
    const normQty = normalizeQuantity(quantity);

    const matchingRules = PACKAGE_RULES
        .filter(rule => rule.sizeSet.some((s) => Math.abs(s - normSize) < 0.01))
        .filter(rule => normQty >= (rule.minQty || 1) && normQty <= (rule.maxQty || Infinity))

    if (matchingRules.length === 0) {
        throw new Error(
            `No package supports ${normQty} items of size ${normSize}". ` +
            `Max allowed: 9x6→50 (2.25"), 12x8→100, 6x6x6→150, 12x6x8→1500+`
        );
    }

    matchingRules[0].dimensions.weight = UNIT_WEIGHT_OZ * normQty;
    return { rule: matchingRules[0], size: normSize, quantity: normQty };
}

function buildParcelFromItems(items) {
    if (!items || !Array.isArray(items) || items.length === 0) {
        throw new Error('items must be a non-empty array of objects with size and quantity');
    }

    const parcels = [];
    let packagingInfo = null;

    items.forEach((item, index) => {
        if (!item || typeof item !== 'object') {
            throw new Error(`Item at index ${index} must be an object with size and quantity`);
        }

        const { size, quantity } = item;
        if (size === undefined || quantity === undefined) {
            throw new Error(`Item at index ${index} must have both size and quantity properties`);
        }

        const picked = pickBestPackageRule({ size, quantity });

        const parcel = {
            length: picked.rule.dimensions.length,
            width: picked.rule.dimensions.width,
            height: picked.rule.dimensions.height,
            weight: picked.rule.dimensions.weight,
        };

        parcels.push(parcel);

        // Store packaging info (use the first item's packaging)
        if (index === 0) {
            packagingInfo = {
                name: picked.rule.name,
                quantity: picked.quantity,
                size: picked.size,
                minQty: picked.rule.minQty || 0,
                maxQty: picked.rule.maxQty || null,
            };
        }
    });

    // Combine all items into a single parcel object
    // Use dimensions from the largest package rule (by volume)
    const largestParcel = parcels.reduce((max, current) => {
        const maxVolume = max.length * max.width * max.height;
        const currentVolume = current.length * current.width * current.height;
        return currentVolume > maxVolume ? current : max;
    });

    // Update packaging info with total quantity if multiple items
    if (items.length > 1) {
        packagingInfo.quantity = 0;
    }

    return {
        parcel: {
            length: largestParcel.length,
            width: largestParcel.width,
            height: largestParcel.height,
            weight: largestParcel.weight,
        },
        packaging: packagingInfo,
    };
}

// ──────────────────────────────────────────────────────────────
// Helper: Default retry + timeout wrapper with better error handling
// ──────────────────────────────────────────────────────────────
const withResilience = async (operation, operationName = "EasyPost operation") => {
    const run = async (bail, attempt) => {
        try {
            // 30-second timeout per attempt
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 30000);

            const result = await operation({ signal: controller.signal });
            clearTimeout(timeout);
            return result;
        } catch (err) {
            // Handle AbortController errors (timeouts)
            if (err.name === 'AbortError' || err.message?.includes('aborted')) {
                const timeoutError = new Error(`${operationName} timed out after 30 seconds`);
                timeoutError.type = 'easypost';
                timeoutError.code = 'TIMEOUT';
                return bail(timeoutError);
            }

            // Don't retry on 4xx errors (client mistakes)
            if (err.code >= 400 && err.code < 500) {
                console.error(`[${operationName}] Permanent failure (no retry):`, err.message);
                return bail(wrapEasyPostError(err, operationName));
            }

            // Don't retry on authentication errors
            if (err.code === 401 || err.statusCode === 401) {
                const authError = wrapEasyPostError(err, `${operationName} - Authentication failed`);
                authError.code = 'AUTH_ERROR';
                return bail(authError);
            }

            // Network/transient errors → retry
            console.warn(`[${operationName}] Attempt ${attempt} failed:`, err.message);
            throw err; // triggers retry
        }
    };

    return asyncRetry(run, {
        retries: 4,
        factor: 2,
        minTimeout: 1000,
        maxTimeout: 10_000,
        onRetry: (error, attemptNumber) => {
            console.warn(
                `[EasyPost] ${operationName} failed (attempt ${attemptNumber}):`,
                error.message
            );
        },
    });
};

// ──────────────────────────────────────────────────────────────
// 1. Validate & Normalize Address (with full error handling)
// ──────────────────────────────────────────────────────────────
async function validateAddress(addressParams, options = {}) {
    if (!addressParams || typeof addressParams !== "object") {
        throw new Error("validateAddress: addressParams must be a non-null object");
    }

    // Validate required fields first
    validateAddressFields(addressParams, "Address");

    const { strict = false, verify = ['delivery'] } = options;
    const sanitized = sanitizeAddress(addressParams);

    try {
        const apiResponse = await withResilience(
            () => easypost.Address.create({
                verify,
                ...sanitized
            }),
            "Address validation"
        );

        // Check if delivery verification succeeded
        const delivery = apiResponse.verifications?.delivery;
        const verified = delivery?.success === true;

        if (verified) {
            console.log("✅ Successfully validated and normalized address");
            return {
                verified: true,
                address: apiResponse,
                normalized: true
            };
        } else {
            const warnings = delivery?.details || [];
            const errors = delivery?.errors || [];

            console.warn("⚠️ Address verification warnings:", warnings);
            console.warn("⚠️ Address verification errors:", errors);

            if (strict) {
                throw wrapEasyPostError(
                    new Error(`Address verification failed: ${errors.join(', ') || 'Unknown error'}`),
                    "Address validation"
                );
            }

            // Return address even if verification failed (non-strict mode)
            return {
                verified: false,
                address: apiResponse,
                normalized: true,
                warnings,
                errors
            };
        }
    } catch (error) {
        if (error.type === 'easypost') {
            throw error;
        }
        throw wrapEasyPostError(error, "Address validation");
    }
}

// ──────────────────────────────────────────────────────────────
// 2. Create Shipment (robust version with full validation)
// ──────────────────────────────────────────────────────────────
async function createShipmentFromDetails(shipmentParams, options = {}) {
    if (!shipmentParams || typeof shipmentParams !== "object") {
        throw new Error("createShipmentFromDetails: shipmentParams must be a non-null object");
    }

    const { to_address, from_address, parcel } = shipmentParams;
    const { validateAddresses = false, strictAddressValidation = false } = options;

    // Validate required fields
    if (!to_address || typeof to_address !== 'object') {
        throw new Error('to_address is required and must be an object');
    }
    if (!from_address || typeof from_address !== 'object') {
        throw new Error('from_address is required and must be an object');
    }

    // Support both single parcel and multiple parcels
    const parcelList = parcel ? [parcel] : [];
    if (!parcelList || parcelList.length === 0) {
        throw new Error('At least one parcel is required');
    }

    // Validate all parcels
    parcelList.forEach((p, index) => {
        try {
            validateParcel(p);
        } catch (error) {
            throw new Error(`Parcel ${index + 1}: ${error.message}`);
        }
    });

    // Validate addresses
    validateAddressFields(to_address, "To address");
    validateAddressFields(from_address, "From address");

    // Optionally validate addresses with EasyPost
    let validatedTo = { address: sanitizeAddress(to_address) };
    let validatedFrom = { address: sanitizeAddress(from_address) };

    if (validateAddresses) {
        try {
            const [toResult, fromResult] = await Promise.allSettled([
                validateAddress(to_address, { strict: strictAddressValidation }),
                validateAddress(from_address, { strict: strictAddressValidation })
            ]);

            if (toResult.status === 'fulfilled') {
                validatedTo = toResult.value;
            } else {
                console.warn("To address validation failed:", toResult.reason?.message);
                if (strictAddressValidation) {
                    throw toResult.reason;
                }
            }

            if (fromResult.status === 'fulfilled') {
                validatedFrom = fromResult.value;
            } else {
                console.warn("From address validation failed:", fromResult.reason?.message);
                if (strictAddressValidation) {
                    throw fromResult.reason;
                }
            }
        } catch (error) {
            if (error.type === 'easypost') {
                throw error;
            }
            console.warn("Address validation failed, proceeding with original addresses");
        }
    }

    // Build payload
    const payload = {
        to_address: validatedTo.address || validatedTo,
        from_address: validatedFrom.address || validatedFrom,
        parcel: parcelList.length === 1 ? {
            length: parcelList[0].length ? parseFloat(parcelList[0].length) : undefined,
            width: parcelList[0].width ? parseFloat(parcelList[0].width) : undefined,
            height: parcelList[0].height ? parseFloat(parcelList[0].height) : undefined,
            weight: parseFloat(parcelList[0].weight), // REQUIRED (ounces!)
            predefined_package: parcelList[0].predefined_package || undefined,
        } : undefined,
    };

    // Handle multiple parcels
    if (parcelList.length > 1) {
        payload.parcels = parcelList.map(p => ({
            length: p.length ? parseFloat(p.length) : undefined,
            width: p.width ? parseFloat(p.width) : undefined,
            height: p.height ? parseFloat(p.height) : undefined,
            weight: parseFloat(p.weight),
            predefined_package: p.predefined_package || undefined,
        }));
    }

    // Remove undefined values (EasyPost is picky)
    const cleanPayload = (obj) => {
        if (Array.isArray(obj)) {
            return obj.map(cleanPayload).filter(item => item !== undefined);
        }
        if (obj && typeof obj === 'object') {
            const cleaned = {};
            for (const [key, value] of Object.entries(obj)) {
                if (value !== undefined && value !== null && value !== '') {
                    if (typeof value === 'object' && !Array.isArray(value)) {
                        const cleanedValue = cleanPayload(value);
                        if (Object.keys(cleanedValue).length > 0) {
                            cleaned[key] = cleanedValue;
                        }
                    } else {
                        cleaned[key] = value;
                    }
                }
            }
            return cleaned;
        }
        return obj;
    };

    const cleanedPayload = cleanPayload(payload);

    try {
        const apiResponse = await withResilience(
            () => easypost.Shipment.create(cleanedPayload),
            "Shipment creation"
        );

        console.log("✅ Shipment created successfully:", apiResponse.id);

        return apiResponse;
    } catch (error) {
        if (error.type === 'easypost') {
            throw error;
        }
        throw wrapEasyPostError(error, "Shipment creation");
    }
}

// ──────────────────────────────────────────────────────────────
// 3. Get Rates for Shipment
// ──────────────────────────────────────────────────────────────
async function getRatesWithShipmentDetails(shipmentId) {
    if (!shipmentId || typeof shipmentId !== "string") {
        throw new Error("getRatesWithShipmentDetails: shipmentId is required and must be a string");
    }

    try {
        const apiResponse = await withResilience(
            () => easypost.Shipment.retrieve(shipmentId),
            "Retrieve shipment for rates"
        );

        // Check if rates are available
        if (!apiResponse.rates || apiResponse.rates.length === 0) {
            throw wrapEasyPostError(
                new Error("No shipping rates available for this shipment"),
                "Get rates"
            );
        }

        console.log(`✅ Retrieved ${apiResponse.rates.length} rates for shipment ${shipmentId}`);

        return apiResponse;
    } catch (error) {
        if (error.type === 'easypost') {
            throw error;
        }
        throw wrapEasyPostError(error, "Get rates");
    }
}

// ──────────────────────────────────────────────────────────────
// 4. Purchase Label for Shipment (with comprehensive error handling)
// ──────────────────────────────────────────────────────────────
async function purchaseLabelForShipment(shipmentId, selectedRateId, insurance = null, purchaseOptions = {}) {
    if (!shipmentId || typeof shipmentId !== "string") {
        throw new Error("purchaseLabelForShipment: shipmentId is required and must be a string");
    }

    if (!selectedRateId || typeof selectedRateId !== "string") {
        throw new Error("purchaseLabelForShipment: selectedRateId is required and must be a string");
    }

    const { label_file_format = 'PNG' } = purchaseOptions;

    try {
        // Retrieve shipment to get rates
        const shipment = await withResilience(
            () => easypost.Shipment.retrieve(shipmentId),
            "Retrieve shipment for purchase"
        );

        // Check if shipment already has a label
        if (shipment.postage_label) {
            console.warn(`⚠️ Shipment ${shipmentId} already has a label. Returning existing label.`);
            let purchasedShipment = null;

            // Convert label format if needed
            if (label_file_format && label_file_format.toUpperCase() !== shipment.postage_label?.label_file_type?.toUpperCase()) {
                try {
                    const converted = await withResilience(
                        () => easypost.Shipment.convertLabelFormat(shipment.id, label_file_format.toUpperCase()),
                        "Convert label format"
                    );
                    purchasedShipment = converted;
                } catch (convertError) {
                    console.warn(`⚠️ Failed to convert label format to ${label_file_format}, using default format:`, convertError.message);
                    // Continue with original format
                }
            }

            console.log("✅ Label purchased successfully:", purchasedShipment.id);

            return {
                shipment_id: purchasedShipment.id ?? shipment.easypost_shipment_id,
                tracking_number: purchasedShipment.tracking_code ?? shipment.tracking_number,
                tracking_url: purchasedShipment.tracker?.public_url ?? shipment.tracking_url,
                label_png_url: purchasedShipment.postage_label.label_url ?? shipment.label_png_url,
                label_pdf_url: purchasedShipment.postage_label.label_pdf_url ?? shipment.label_pdf_url,
                label_zpl_url: purchasedShipment.postage_label.label_zpl_url ?? shipment.label_zpl_url,
                label_file_format: purchasedShipment.postage_label.label_file_type ?? shipment.label_format,
                selected_rate: purchasedShipment.selected_rate ? {
                    rate_id: purchasedShipment.selected_rate.id,
                    carrier: purchasedShipment.selected_rate.carrier,
                    service: purchasedShipment.selected_rate.service,
                    shipment_cost: parseFloat(purchasedShipment.selected_rate.rate),
                    currency: purchasedShipment.selected_rate.currency ?? 'USD',
                } : null,
                easypost_tracker_id: purchasedShipment.tracker?.id ?? shipment.easypost_tracker_id,
                shipment: purchasedShipment ?? shipment,
            };
        }

        // Find the selected rate
        const selectedRate = shipment.rates?.find(rate => rate.id === selectedRateId);

        if (!selectedRate) {
            throw wrapEasyPostError(
                new Error(`Rate ${selectedRateId} not found in shipment rates. Available rates: ${shipment.rates?.map(r => r.id).join(', ') || 'none'}`),
                "Purchase label"
            );
        }

        // Validate insurance amount if provided
        if (insurance !== null && insurance !== undefined) {
            const insuranceAmount = parseFloat(insurance);
            if (isNaN(insuranceAmount) || insuranceAmount < 0) {
                throw new Error("Insurance amount must be a non-negative number");
            }
            // EasyPost insurance max is typically $5000
            if (insuranceAmount > 5000) {
                throw new Error("Insurance amount cannot exceed $5000");
            }
        }

        // Purchase the label
        let purchasedShipment = await withResilience(
            () => easypost.Shipment.buy(shipment.id, selectedRate, insurance || undefined),
            "Purchase shipment label"
        );

        // Return comprehensive shipment data
        return {
            shipment_id: purchasedShipment.id,
            tracking_number: purchasedShipment.tracking_code,
            tracking_url: purchasedShipment.tracker?.public_url ?? null,
            label_png_url: purchasedShipment.postage_label?.label_url ?? null,
            label_pdf_url: purchasedShipment.postage_label?.label_pdf_url ?? null,
            label_zpl_url: purchasedShipment.postage_label?.label_zpl_url ?? null,
            label_file_format: purchasedShipment.postage_label?.label_file_type ?? label_file_format,
            selected_rate: purchasedShipment.selected_rate ? {
                rate_id: purchasedShipment.selected_rate.id,
                carrier: purchasedShipment.selected_rate.carrier,
                service: purchasedShipment.selected_rate.service,
                shipment_cost: parseFloat(purchasedShipment.selected_rate.rate),
                currency: purchasedShipment.selected_rate.currency ?? 'USD',
            } : null,
            easypost_tracker_id: purchasedShipment.tracker?.id ?? null,
            shipment: purchasedShipment,
        };
    } catch (error) {
        if (error.type === 'easypost') {
            throw error;
        }
        throw wrapEasyPostError(error, "Purchase label");
    }
}

// ──────────────────────────────────────────────────────────────
// 5. All-in-one: Create → Purchase → Return full shipment with label
// ──────────────────────────────────────────────────────────────
async function createAndPurchaseShipment(shipmentParams, selectedRateId = null, insurance = null, labelFormat = "PDF", options = {}) {
    try {
        // Create shipment
        const shipment = await createShipmentFromDetails(shipmentParams, options);

        // Get rates
        const ratesResponse = await getRatesWithShipmentDetails(shipment.id);

        // Select rate
        let rateToPurchase = null;

        if (selectedRateId) {
            // Use provided rate ID
            rateToPurchase = ratesResponse.rates.find(rate => rate.id === selectedRateId);
            if (!rateToPurchase) {
                throw wrapEasyPostError(
                    new Error(`Rate ${selectedRateId} not found in available rates`),
                    "Create and purchase shipment"
                );
            }
        } else {
            // Use lowest rate by default
            if (ratesResponse.rates && ratesResponse.rates.length > 0) {
                rateToPurchase = ratesResponse.lowestRate();
            } else {
                throw wrapEasyPostError(
                    new Error("No rates available for this shipment"),
                    "Create and purchase shipment"
                );
            }
        }

        // Purchase label
        const purchaseOptions = {
            label_file_format: labelFormat.toUpperCase(),
        };

        const result = await purchaseLabelForShipment(
            shipment.id,
            rateToPurchase.id,
            insurance,
            purchaseOptions
        );

        return result;
    } catch (error) {
        if (error.type === 'easypost') {
            throw error;
        }
        throw wrapEasyPostError(error, "Create and purchase shipment");
    }
}

// ──────────────────────────────────────────────────────────────
// 6. Retrieve Shipment (helper function)
// ──────────────────────────────────────────────────────────────
async function retrieveShipment(shipmentId) {
    if (!shipmentId || typeof shipmentId !== "string") {
        throw new Error("retrieveShipment: shipmentId is required and must be a string");
    }

    try {
        const shipment = await withResilience(
            () => easypost.Shipment.retrieve(shipmentId),
            "Retrieve shipment"
        );

        return shipment;
    } catch (error) {
        if (error.type === 'easypost') {
            throw error;
        }
        throw wrapEasyPostError(error, "Retrieve shipment");
    }
}

// ──────────────────────────────────────────────────────────────
// 7. Refund Shipment (void label)
// ──────────────────────────────────────────────────────────────
async function refundShipment(shipmentId) {
    if (!shipmentId || typeof shipmentId !== "string") {
        throw new Error("refundShipment: shipmentId is required and must be a string");
    }

    try {
        const shipment = await withResilience(
            () => easypost.Shipment.retrieve(shipmentId),
            "Retrieve shipment for refund"
        );

        if (!shipment.postage_label) {
            throw wrapEasyPostError(
                new Error("Shipment does not have a label to refund"),
                "Refund shipment"
            );
        }

        const refundedShipment = await withResilience(
            () => easypost.Shipment.refund(shipment.id),
            "Refund shipment"
        );

        console.log("✅ Shipment refunded successfully:", refundedShipment.id);

        return refundedShipment;
    } catch (error) {
        if (error.type === 'easypost') {
            throw error;
        }
        throw wrapEasyPostError(error, "Refund shipment");
    }
}

module.exports = {
    validateAddress,
    createShipmentFromDetails,
    getRatesWithShipmentDetails,
    purchaseLabelForShipment,
    createAndPurchaseShipment,
    retrieveShipment,
    refundShipment,
    wrapEasyPostError, // Export for testing/debugging
    buildParcelFromItems,
};
