const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const multer = require("multer");
const nodemailer = require("nodemailer");
const path = require("path");
const fs = require("fs");

// Import Models
const User = require('./models/User'); // Your existing User model
// You need to create this Report model (code provided below)
const Report = require("./models/Report"); 

dotenv.config();
const app = express();

// ----------------- MIDDLEWARE -----------------
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files (uploaded images)
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/clean_uploads", express.static(path.join(__dirname, "clean_uploads")));

// ----------------- MONGODB CONNECTION -----------------
mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/wasteToBest")
  .then(() => console.log("✅ MongoDB Connected"))
  .catch(err => console.log("❌ DB Error:", err));

// ----------------- CONFIGURATION (MULTER & EMAIL) -----------------

// 1. Storage for Dirty/Report Images
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, "uploads")),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname)),
});
const upload = multer({ storage });

// 2. Storage for Clean Images (for Admin)
const cleanStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, "clean_uploads")),
  filename: (req, file, cb) => cb(null, "clean_" + Date.now() + path.extname(file.originalname)),
});
const uploadClean = multer({ storage: cleanStorage });

// 3. Email Transporter (Use your details here)
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "singhyadavashutosh69@gmail.com", // Replace with your email if different
    pass: "oqycgrbzmwwfmoxk", // Your App Password
  },
});

// ====================================================
//                 SECTION 1: AUTH ROUTES
// ====================================================

// REGISTER
app.post('/register', async (req, res) => {
  const { email, password, role } = req.body;
  if(!email || !password) return res.status(400).json({ message: "Email and Password required" });

  try {
    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ message: "User already exists" });

    const newUser = new User({ email, password, role: role || 'user' });
    await newUser.save();
    console.log(`✅ New User Registered: ${email}`);
    res.status(201).json({ message: "User registered successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// LOGIN
app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.password !== password) return res.status(400).json({ message: "Invalid Password" });

    res.json({ success: true, message: "Login successful", role: user.role, email: user.email });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ====================================================
//              SECTION 2: REPORT ROUTES
// ====================================================

// SUBMIT REPORT (User uploads image)
app.post("/submit", upload.single("image"), async (req, res) => {
  try {
    const report = {
      username: req.body.username,
      phone: req.body.phone,
      email: req.body.email,
      full_address: req.body.full_address,
      latitude: req.body.latitude,
      longitude: req.body.longitude,
      image: req.file.filename,
    };

    await Report.create(report);

    // Send email to ADMIN notifying them of new report
    // (You can change 'to' to your specific admin email)
    await transporter.sendMail({
      from: "Waste To Best",
      to: req.body.admin_email, 
      subject: "New Garbage Report",
      html: `<h2>New Garbage Report</h2><p>From: ${req.body.username}</p>`,
      attachments: [{ filename: req.file.filename, path: req.file.path }],
    });

    return res.json({ success: true, message: "Report submitted" });
  } catch (err) {
    console.log("Error:", err);
    res.status(500).json({ success: false, message: "Server Error" });
  }
});

// GET ALL REPORTS (For Admin Dashboard)
app.get("/all-reports", async (req, res) => {
  try {
    const reports = await Report.find().sort({ createdAt: -1 });
    return res.json({ success: true, reports });
  } catch (err) {
    return res.json({ success: false });
  }
});

// SEND CLEAN IMAGE + DELETE REPORT (Admin Action)
app.post("/send-clean-image/:id", uploadClean.single("cleanImage"), async (req, res) => {
  try {
    const reportId = req.params.id;
    const { email } = req.body; // Email of the user who reported it

    if (!req.file) return res.json({ success: false, message: "Upload clean image first" });

    await transporter.sendMail({
      from: "Waste To Best",
      to: email,
      subject: "Your Location is Clean ✔",
      html: `<h2>Good News! The garbage you reported has been cleaned.</h2>`,
      attachments: [{ filename: req.file.filename, path: req.file.path }],
    });

    await Report.findByIdAndDelete(reportId);
    return res.json({ success: true, deletedId: reportId });
  } catch (err) {
    console.log(err);
    return res.json({ success: false, message: "Email error" });
  }
});

// ----------------- START SERVER -----------------
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));