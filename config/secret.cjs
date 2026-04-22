const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(process.cwd(), '.env') });

module.exports.secret = {
  port: process.env.PORT,
  env: process.env.NODE_ENV,

  cab_backend_url:
    process.env.NODE_ENV === 'development'
      ? process.env.API_URL_LOCALE
      : process.env.API_URL_REMOTE,

  db_url: process.env.MONGO_URI,
  token_secret: process.env.TOKEN_SECRET,
  jwt_secret_for_verify: process.env.JWT_SECRET_FOR_VERIFY,

  email_service: process.env.SERVICE,
  email_user: process.env.EMAIL_USER,
  email_pass: process.env.EMAIL_PASS,
  email_host: process.env.HOST,
  email_port: process.env.EMAIL_PORT,

  cloudinary_name: process.env.CLOUDINARY_NAME,
  cloudinary_api_key: process.env.CLOUDINARY_API_KEY,
  cloudinary_api_secret: process.env.CLOUDINARY_API_SECRET,
  cloudinary_upload_preset: process.env.CLOUDINARY_UPLOAD_PRESET,

  stripe_secret_key: process.env.STRIPE_SECRET_KEY,
  stripe_webhook_secret: process.env.STRIPE_WEBHOOK_SECRET,
  stripe_price_id: process.env.STRIPE_PRICE_ID,

  stripe_price_monthly: process.env.STRIPE_PRICE_MONTHLY,
  stripe_price_yearly: process.env.STRIPE_PRICE_YEARLY,
  stripe_price_life_time: process.env.STRIPE_PRICE_LIFETIME,

  client_url:
    process.env.NODE_ENV === 'development'
      ? process.env.STORE_URL_LOCALE
      : process.env.STORE_URL_REMOTE,
  admin_url:
    process.env.NODE_ENV === 'development'
      ? process.env.ADMIN_URL_LOCALE
      : process.env.ADMIN_URL_REMOTE,

  zoho_client_id: process.env.ZOHO_CLIENT_ID,
  zoho_client_secret: process.env.ZOHO_CLIENT_SECRET,
  zoho_refresh_token: process.env.ZOHO_REFRESH_TOKEN,

  easypost_api_key: process.env.NODE_ENV === 'development'
    ? process.env.EASYPOST_TEST_API_KEY
    : process.env.EASYPOST_API_KEY,

  tolt_api_url: process.env.NODE_ENV === 'development'
    ? process.env.TOLT_BASE_API_URL
    : process.env.TOLT_BASE_API_URL,

  tolt_api_key: process.env.NODE_ENV === 'development'
    ? process.env.TOLT_TEST_API_KEY
    : process.env.TOLT_LIVE_API_KEY,
};
