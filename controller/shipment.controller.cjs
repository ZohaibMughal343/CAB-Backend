const { ApiError } = require('../errors/ApiError.cjs');
const Shipment = require('../models/Shipment.cjs');
const shipperService = require('../services/shipper.service.cjs');

const parseWebhookPayload = (req) => {
    if (!req || !req.body) return {};
    if (Buffer.isBuffer(req.body)) {
        try {
            return JSON.parse(req.body.toString('utf8') || '{}');
        } catch (err) {
            console.error('[EasyPost] Failed to parse webhook payload:', err.message);
            return {};
        }
    }
    return req.body || {};
};

const findShipmentByEasyPostIds = async ({ trackerId, shipmentId, trackingNumber }) => {
    if (trackerId) {
        const byTracker = await Shipment.findOne({ easypost_tracker_id: trackerId });
        if (byTracker) return byTracker;
    }
    if (shipmentId) {
        const byShipment = await Shipment.findOne({ easypost_shipment_id: shipmentId });
        if (byShipment) return byShipment;
    }
    if (trackingNumber) {
        return Shipment.findOne({ tracking_number: trackingNumber });
    }
    return null;
};

const mapTrackerStatus = (status) => {
    if (!status) return null;
    const normalized = status.toLowerCase();
    switch (normalized) {
        case 'delivered':
            return 'delivered';
        case 'out_for_delivery':
        case 'in_transit':
        case 'pre_transit':
            return 'in_transit';
        case 'return_to_sender':
        case 'cancelled':
        case 'failure':
            return 'failed';
        default:
            return null;
    }
};

const handleTrackerUpdated = async (tracker = {}) => {
    const trackerId = tracker.id || tracker.object_id;
    const trackingNumber = tracker.tracking_code || tracker.tracking_number;
    const normalizedStatus = mapTrackerStatus(tracker.status);

    const shipment = await findShipmentByEasyPostIds({ trackerId, trackingNumber });
    if (!shipment) {
        console.warn('[EasyPost] tracker.updated but no matching shipment found', {
            trackerId,
            trackingNumber,
        });
        return;
    }

    if (normalizedStatus) {
        shipment.status = normalizedStatus;
    }
    if (tracker.public_url) shipment.tracking_url = tracker.public_url;
    if (trackingNumber) shipment.tracking_number = trackingNumber;
    if (trackerId) shipment.easypost_tracker_id = trackerId;

    await shipment.save();
};

const handleShipmentCreated = async (shipmentEvent = {}) => {
    const shipmentId = shipmentEvent.id;
    const trackerId = shipmentEvent.tracker?.id || shipmentEvent.tracker;
    const trackingNumber =
        shipmentEvent.tracking_code ||
        shipmentEvent.tracking_number ||
        shipmentEvent.tracker?.tracking_code;

    const shipment = await findShipmentByEasyPostIds({ trackerId, shipmentId, trackingNumber });
    if (!shipment) {
        console.warn('[EasyPost] shipment.created but no matching shipment found', {
            shipmentId,
            trackerId,
            trackingNumber,
        });
        return;
    }

    shipment.status = shipment.status === 'pending_label' ? 'rates_fetched' : shipment.status;
    if (shipmentId) shipment.easypost_shipment_id = shipmentId;
    if (trackerId) shipment.easypost_tracker_id = trackerId;
    if (trackingNumber) shipment.tracking_number = trackingNumber;
    if (shipmentEvent.to_address) shipment.to_address = shipmentEvent.to_address;
    if (shipmentEvent.from_address) shipment.from_address = shipmentEvent.from_address;

    await shipment.save();
};

const handleShipmentPurchased = async (shipmentEvent = {}) => {
    const shipmentId = shipmentEvent.id;
    const trackerId = shipmentEvent.tracker?.id || shipmentEvent.tracker;
    const trackingNumber =
        shipmentEvent.tracking_code ||
        shipmentEvent.tracking_number ||
        shipmentEvent.tracker?.tracking_code;

    const shipment = await findShipmentByEasyPostIds({ trackerId, shipmentId, trackingNumber });
    if (!shipment) {
        console.warn('[EasyPost] shipment.purchased but no matching shipment found', {
            shipmentId,
            trackerId,
            trackingNumber,
        });
        return;
    }

    shipment.status = 'label_purchased';
    shipment.label_png_url = shipmentEvent.postage_label?.label_url ?? shipment.label_png_url;
    shipment.label_pdf_url = shipmentEvent.postage_label?.label_pdf_url ?? shipment.label_pdf_url;
    shipment.label_zpl_url = shipmentEvent.postage_label?.label_zpl_url ?? shipment.label_zpl_url;
    shipment.label_format =
        shipmentEvent.postage_label?.label_file_type ?? shipment.label_format;
    shipment.selected_rate = shipmentEvent.selected_rate ?? shipment.selected_rate;
    if (shipmentEvent.tracker?.public_url) shipment.tracking_url = shipmentEvent.tracker.public_url;
    if (trackingNumber) shipment.tracking_number = trackingNumber;
    if (trackerId) shipment.easypost_tracker_id = trackerId;
    if (shipmentId) shipment.easypost_shipment_id = shipmentId;

    await shipment.save();
};

/**
 * EasyPost webhook handler
 * Handles tracker/shipment events and keeps our DB in sync.
 */
const handleEasyPostWebhook = async (req, res) => {
    const payload = parseWebhookPayload(req);

    try {
        const { description, result: apiResponse } = payload;

        switch (description) {
            case 'tracker.updated':
                await handleTrackerUpdated(apiResponse);
                break;
            case 'shipment.created':
                await handleShipmentCreated(apiResponse);
                break;
            case 'shipment.purchased':
                await handleShipmentPurchased(apiResponse);
                break;
            default:
                console.log(`[EasyPost] Unhandled event: ${description}`);
        }
    } catch (err) {
        console.error('[EasyPost] Webhook handler error:', err.message);
        // Intentionally continue: EasyPost will retry on non-2xx
    }
    return res.status(200).json({ received: true });
};

const createAndPurchaseLabel = async (req, res) => {
    const { to_address, from_address, orderedItems } = req.body;

    // ────── Input Validation ──────
    if (!to_address || typeof to_address !== 'object') {
        throw new ApiError(400, 'to_address is required and must be an object');
    }
    if (!from_address || typeof from_address !== 'object') {
        throw new ApiError(400, 'from_address is required and must be an object');
    }

    // Build parcel from items if provided, otherwise expect parcel
    let parcelInput = null;
    let packagingMeta = null;

    if (orderedItems) {
        try {
            const derived = shipperService.buildParcelFromItems(orderedItems);
            parcelInput = derived.parcel;
            packagingMeta = derived.packaging;
        } catch (err) {
            throw new ApiError(400, err.message);
        }
    }

    if (!parcelInput || typeof parcelInput !== 'object') {
        throw new ApiError(
            400,
            'Provide either items {size, quantity} or a parcel object'
        );
    }
    if (!parcelInput.weight || isNaN(parseFloat(parcelInput.weight))) {
        throw new ApiError(
            400,
            'parcel.weight (in ounces) is required and must be a valid number'
        );
    }

    try {
        const carrierResponse = await shipperService.createAndPurchaseShipment(
            { to_address, from_address, parcel: parcelInput }, null, null, 'PDF'
        );

        // ────── Success Response ──────
        res.status(201).json({
            success: true,
            message: 'Shipment created and label purchased successfully',
            data: {
                shipment_id: carrierResponse.shipment_id,
                label_png_url: carrierResponse.label_png_url ?? null,
                label_pdf_url: carrierResponse.label_pdf_url ?? null,
                label_zpl_url: carrierResponse.label_zpl_url ?? null,
                tracking_number: carrierResponse.tracking_number,
                tracking_url: carrierResponse.tracking_url,
                label_file_format: carrierResponse.label_file_format,
                selected_rate: carrierResponse.selected_rate,
                easypost_tracker_id: carrierResponse.easypost_tracker_id,
                packaging: packagingMeta || null,
            },
        });
    } catch (error) {
        if (error.type === 'easypost') {
            throw new ApiError(
                502,
                `EasyPost Error: ${error.message} (${error.code || 'unknown'})`
            );
        }
        throw error;
    }
};

const getShipmentByOrderId = async (req, res) => {
    const order_id = req.params.orderId;
    const shipment = await Shipment.findOne({
        order: order_id
    }).populate({
        path: 'order',
        select: 'orderId totalAmount email name createdAt status paymentStatus',
        populate: { path: 'user', select: 'name email' }
    });

    res.status(200).json({
        success: true,
        data: shipment,
    });
};

const getShipmentRateDetails = async (req, res) => {
    const { to_address, from_address, orderedItems } = req.body;

    // ────── Input Validation ──────
    if (!to_address || typeof to_address !== 'object') {
        throw new ApiError(400, 'to_address is required and must be an object');
    }
    if (!from_address || typeof from_address !== 'object') {
        throw new ApiError(400, 'from_address is required and must be an object');
    }

    let parcelInput = null;
    let packagingMeta = null;

    if (orderedItems) {
        try {
            const derived = shipperService.buildParcelFromItems(orderedItems);
            parcelInput = derived.parcel;
            packagingMeta = derived.packaging;
        } catch (err) {
            throw new ApiError(400, err.message);
        }
    }

    if (!parcelInput || typeof parcelInput !== 'object') {
        throw new ApiError(
            400,
            'Provide either items {size, quantity} or a parcel object'
        );
    }
    if (!parcelInput.weight || isNaN(parseFloat(parcelInput.weight))) {
        throw new ApiError(
            400,
            'parcel.weight (in ounces) is required and must be a valid number'
        );
    }

    try {
        const carrierResponse = await shipperService.createShipmentFromDetails({
            to_address,
            from_address,
            parcel: parcelInput,
        });
        const ratesResponse = await shipperService.getRatesWithShipmentDetails(carrierResponse.id);

        const sortedRates = ratesResponse.rates.sort((a, b) =>
            parseFloat(a.rate) - parseFloat(b.rate)
        );

        res.status(200).json({
            success: true,
            message: 'Shipping rates retrieved successfully',
            data: {
                shipment_id: ratesResponse.id || null,
                rates: sortedRates.map(rate => ({
                    rate_id: rate.id || null,
                    carrier: rate.carrier,
                    service: rate.service,
                    rate: parseFloat(rate.rate),
                    currency: rate.currency || 'USD',
                    estimated_days: rate.est_delivery_days || rate.delivery_days || null,
                    delivery_date_guaranteed: !!rate.delivery_date_guaranteed,
                    retail_rate: rate.retail_rate ? parseFloat(rate.retail_rate) : null,
                    list_rate: rate.list_rate ? parseFloat(rate.list_rate) : null,
                })),
                lowest_rate: sortedRates[0]
                    ? {
                        carrier: sortedRates[0].carrier,
                        service: sortedRates[0].service,
                        rate: parseFloat(sortedRates[0].rate),
                        estimated_days: sortedRates[0].est_delivery_days || null
                    }
                    : null
                ,
                packaging: packagingMeta || null
            }
        });
    } catch (error) {
        if (error.type === 'easypost') {
            throw new ApiError(
                502,
                `EasyPost Error: ${error.message} (${error.code || 'unknown'})`
            );
        }
        throw error;
    }
};

const purchaseLabelForShipment = async (req, res) => {
    const rate_id = req.params.rateId;
    const label_format = req.query.format;
    const shipment_id = req.params.shipmentId;

    if (!rate_id || typeof rate_id !== 'string') {
        throw new ApiError(400, 'rate_id is required and must be a string');
    }
    if (!shipment_id || typeof shipment_id !== 'string') {
        throw new ApiError(400, 'shipment_id is required and must be a string');
    }

    try {
        let shipment = await Shipment.findOne({ easypost_shipment_id: shipment_id });

        const carrierResponse = await shipperService.purchaseLabelForShipment(
            shipment_id, rate_id, null, { label_file_format: label_format.toUpperCase() }
        );

        if (shipment) {
            shipment.status = 'label_purchased';
            shipment.easypost_shipment_id = carrierResponse.shipment_id;
            shipment.easypost_tracker_id = carrierResponse.easypost_tracker_id;
            shipment.tracking_number = carrierResponse.tracking_number;
            shipment.tracking_url = carrierResponse.tracking_url;
            shipment.label_png_url = carrierResponse.label_png_url ?? shipment.label_png_url;
            shipment.label_pdf_url = carrierResponse.label_pdf_url ?? shipment.label_pdf_url;
            shipment.label_zpl_url = carrierResponse.label_zpl_url ?? shipment.label_zpl_url;

            // Ensure label_format matches enum: convert "image/png" → "PNG", "application/pdf" → "PDF"
            if (carrierResponse.label_file_format) {
                let normalizedFormat = carrierResponse.label_file_format;
                if (typeof normalizedFormat === "string") {
                    // Accept both MIME type and direct formats
                    if (normalizedFormat.toLowerCase().includes("pdf")) {
                        normalizedFormat = "PDF";
                    } else if (normalizedFormat.toLowerCase().includes("zpl")) {
                        normalizedFormat = "ZPL";
                    } else if (normalizedFormat.toLowerCase().includes("png")) {
                        normalizedFormat = "PNG";
                    }
                }
                shipment.label_format = normalizedFormat;
            }

            shipment.selected_rate = carrierResponse.selected_rate || shipment.selected_rate;
            await shipment.save();
        }

        res.status(201).json({
            success: true,
            message: 'Label purchased successfully',
            data: {
                shipment_id: carrierResponse.shipment_id,
                label_png_url: carrierResponse.label_png_url ?? null,
                label_pdf_url: carrierResponse.label_pdf_url ?? null,
                label_zpl_url: carrierResponse.label_zpl_url ?? null,
                tracking_number: carrierResponse.tracking_number,
                tracking_url: carrierResponse.tracking_url,
                label_file_format: carrierResponse.label_file_format,
                selected_rate: carrierResponse.selected_rate,
                easypost_tracker_id: carrierResponse.easypost_tracker_id,
            },
        });
    } catch (error) {
        if (error.type === 'easypost') {
            throw new ApiError(
                502,
                `EasyPost Error: ${error.message} (${error.code || 'unknown'})`
            );
        }
        throw error;
    }
};

module.exports = {
    handleEasyPostWebhook,
    createAndPurchaseLabel,
    getShipmentByOrderId,
    getShipmentRateDetails,
    purchaseLabelForShipment,
};
