// models/Shipment.cjs
const mongoose = require('mongoose');

const shipmentSchema = new mongoose.Schema(
    {
        order: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Order',
        },
        status: {
            type: String,
            enum: [
                'pending_label',     // Created on order → waiting for admin
                'rates_fetched',     // Optional: rates fetched but not bought
                'label_purchased',   // Label bought → tracking exists
                'in_transit',
                'delivered',
                'failed',
                'voided',
                'refunded',
            ],
            default: 'pending_label',
            index: true,
        },

        // ────── EasyPost IDs ──────
        easypost_shipment_id: { type: String, unique: true, sparse: true }, // e.g., "shp_..."
        easypost_tracker_id: { type: String },   // created automatically by EasyPost

        // ────── Addresses (stored normalized when possible) ──────
        from_address: {
            name: String,
            company: String,
            street1: String,
            street2: String,
            city: String,
            state: String,
            zip: String,
            country: { type: String, default: 'US' },
            phone: String,
            email: String,
            residential: { type: Boolean, default: false },
        },
        to_address: {
            name: { type: String, required: true },
            company: String,
            street1: { type: String, required: true },
            street2: String,
            city: { type: String, required: true },
            state: String,
            zip: { type: String, required: true },
            country: { type: String, default: 'US' },
            phone: String,
            email: String,
            residential: { type: Boolean, default: true },
        },

        // Optional: return address (for returns)
        return_address: {
            name: String,
            street1: String,
            street2: String,
            city: String,
            state: String,
            zip: String,
            country: { type: String, default: 'US' },
        },

        // ────── Parcel (supports multiple packages if needed) ──────
        parcels: [
            {
                length: { type: Number, default: 10 },
                width: { type: Number, default: 8 },
                height: { type: Number, default: 2 },
                weight: { type: Number, required: true }, // in ounces
                predefined_package: String, // e.g., "FlatRateEnvelope", "SmallFlatRateBox"
            },
        ],

        // ────── Selected Rate & Label Info ──────
        selected_rate: {
            rate_id: String,           // EasyPost rate ID
            carrier: String,           // "USPS", "UPS", "FedEx"
            service: String,           // "First", "Priority", "Ground"
            shipment_cost: Number,     // in USD (e.g., 8.45)
            currency: { type: String, default: 'USD' },
        },

        tracking_number: { type: String },
        tracking_url: { type: String },
        label_png_url: { type: String },       // PNG link
        label_pdf_url: { type: String },       // PDF link
        label_zpl_url: { type: String },       // ZPL link
        label_format: { type: String, enum: ['PDF', 'ZPL', 'PNG'], default: 'PDF' },
        label_file: { type: String },          // optional: store base64 or S3 path if you save it

        // ────── Insurance & Extras ──────
        insurance: {
            amount: { type: Number, default: 0 },
            provider: String,
        },

        // ────── Raw EasyPost Objects (great for debugging/support) ──────
        easypost_shipment_object: { type: Object }, // full response from create shipment
        easypost_rate_object: { type: Object },
        easypost_label_object: { type: Object },

        // ────── Metadata ──────
        notes: String,                 // admin notes
        is_test: { type: Boolean, default: process.env.NODE_ENV !== 'production' },
    },
    { timestamps: true }
);

// ────── Indexes for Admin Panel Performance ──────
shipmentSchema.index({ status: 1, createdAt: -1 });
shipmentSchema.index({ tracking_number: 1 });
shipmentSchema.index({ 'selected_rate.carrier': 1 });

// ────── Virtual: Total weight in ounces ──────
shipmentSchema.virtual('total_weight_oz').get(function () {
    return this.parcels.reduce((sum, p) => sum + (p.weight || 0), 0);
});

const Shipment = mongoose.models.Shipment || mongoose.model('Shipment', shipmentSchema);
module.exports = Shipment