const mongoose = require("mongoose");

const reportSchema = new mongoose.Schema({
  username: String,
  phone: String,
  email: String,
  full_address: String,
  latitude: Number,
  longitude: Number,
  image: String, // Store filename
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Report", reportSchema);