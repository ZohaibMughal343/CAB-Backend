/**
 * Shipment configuration (EasyPost from_address, etc.)
 * Override via environment variables where needed.
 */
module.exports = {
  from_address: {
    street1: process.env.SHIPMENT_FROM_STREET1 || '417 montgomery street',
    street2: process.env.SHIPMENT_FROM_STREET2 || 'FL 5',
    city: process.env.SHIPMENT_FROM_CITY || 'San Francisco',
    state: process.env.SHIPMENT_FROM_STATE || 'CA',
    zip: process.env.SHIPMENT_FROM_ZIP || '94104',
    country: process.env.SHIPMENT_FROM_COUNTRY || 'US',
    company: process.env.SHIPMENT_FROM_COMPANY || 'EasyPost',
    phone: process.env.SHIPMENT_FROM_PHONE || '415-123-4567',
  },
};
