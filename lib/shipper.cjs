require('dotenv').config({ path: '../.env' });
const EasyPostClient = require('@easypost/api');
const { secret } = require('../config/secret.cjs');

if (!secret.easypost_api_key) {
    throw new Error('🔴 EASYPOST_API_KEY is not defined in .env file 🔴');
}

// Initialize EasyPostClient with your API token
const client = new EasyPostClient(secret.easypost_api_key, {
    timeout: 120000,
    baseUrl: 'https://api.easypost.com/v2/',
});
module.exports = client;
