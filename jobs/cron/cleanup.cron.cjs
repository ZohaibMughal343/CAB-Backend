const cron = require("node-cron");
const Order = require("../../models/Order.cjs");

const startCleanupJob = () => {
    cron.schedule("*/5 * * * *", async () => {
        console.log("Running unpaid order cleanup job...");

        const expiryTime = new Date(Date.now() - 24 * 60 * 60 * 1000);

        // Find unpaid orders older than 24 hours
        const session = await Order.find({
            paymentStatus: "pending",
            createdAt: { $lt: expiryTime }
        });

        for (const individual of session) {
            await Order.findByIdAndDelete(individual._id);
        }
    });
};

module.exports = { startCleanupJob };