const cron = require("node-cron");
const Order = require("../../models/Order.cjs");

const startCleanupJob = () => {
    // Runs every day at midnight
    cron.schedule("0 0 * * *", async () => {
        console.log("Running unpaid order cleanup job...");

        try {
            // Time 24 hours ago
            const cutoffTime = new Date(Date.now() - 24 * 60 * 60 * 1000);

            // Find unpaid orders older than 24 hours
            const orders = await Order.find({
                paymentStatus: "pending",
                createdAt: { $lt: cutoffTime }
            });

            for (const order of orders) {
                await Order.findByIdAndDelete(order._id);
            }

            console.log(`Cleanup complete. Cancelled ${orders.length} orders.`);
        } catch (error) {
            console.error("Cleanup job failed:", error);
        }
    });
};

module.exports = { startCleanupJob };