const { secret } = require('./secret.cjs');
const { Cloudinary } = require('../helpers/cloudinary.helpers.cjs');
const { startCleanupJob } = require('../jobs/cron/cleanup.cron.cjs');

/**
 * Bootstraps all third-party service connections and background jobs.
 * Must be called once at application startup before handling any requests.
 */
function bootstrap() {
    // Configure Cloudinary SDK with credentials from secret config.
    // Subsequent calls to Cloudinary.getInstance() require no arguments.
    Cloudinary.getInstance({
        cloud_name: secret.cloudinary_name,
        api_key: secret.cloudinary_api_key,
        api_secret: secret.cloudinary_api_secret,
    });

    // Starting cron jobs to cancel unpaid orders after 24 hours
    startCleanupJob();
}

module.exports = bootstrap;