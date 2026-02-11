const mongoose = require("mongoose");

const ElementCategorySchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        unique: true,
    },
    // description: {
    //     type: String,
    //     required: true
    // },
    createdAt: {
        type: Date,
        default: Date.now,
    },
    updatedAt: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model("ElementCategory", ElementCategorySchema);
