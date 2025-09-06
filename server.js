require('dotenv').config(); // Load environment variables first
console.log("Loaded Email:", process.env.EMAIL_USER);
const express = require("express");
const path = require("path");
const multer = require("multer");
const mongoose = require("mongoose");
const nodemailer = require("nodemailer");

const Faculty = require("./models/FacultyUser");
const Student = require("./models/StudentUser");
const ODRequest = require("./models/ODRequest");
const app = express();
const PORT = 3000;

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// MongoDB connection
mongoose.connect("mongodb://127.0.0.1:27017/smart_attendance3")
  .then(() => console.log("✅ Connected to MongoDB"))
  .catch((err) => console.error("❌ MongoDB error:", err));

// Multer storage setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "public/uploads");
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + file.originalname;
    cb(null, uniqueSuffix);
  }
});
const upload = multer({ storage });

// ✅ Nodemailer setup
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER, // from .env
    pass: process.env.EMAIL_PASS  // from .env
  }
});

function sendLowAttendanceEmail(name, email, percentage) {
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: email,
    subject: '⚠️ Attendance Warning - Immediate Action Required',
    html: `
      <p style="font-size:16px;">Dear ${name},</p>
      <p style="color:red;"><strong>Warning:</strong> Your current attendance stands at <strong>${percentage}%</strong>, which is below the acceptable threshold.</p>
      <p>This is a serious concern and may affect your eligibility for exams or other academic activities.</p>
      <p>Please take immediate steps to improve your attendance.</p>
      <p style="margin-top:20px;">Regards,<br>Attendance Monitoring System</p>
    `
  };

  return transporter.sendMail(mailOptions);
}


// Landing page
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "welcome.html"));
});

// Login pages
app.get("/student-login", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "student-login.html"));
});
app.get("/faculty-login", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "faculty-login.html"));
});

// Student Login
app.post("/student-login", async (req, res) => {
  const { studentId, password } = req.body;
  try {
    const student = await Student.findOne({ studentId });
    if (student && student.password === password) {
      res.sendFile(path.join(__dirname, "public", "student-dashboard.html"));
    } else {
      res.status(401).send("❌ Invalid Student ID or Password");
    }
  } catch (err) {
    console.error("Student login error:", err);
    res.status(500).send("❌ Server error");
  }
});

// Faculty Login
app.post("/faculty-login", async (req, res) => {
  const { facultyId, password } = req.body;
  try {
    const faculty = await Faculty.findOne({ facultyId });
    if (faculty && faculty.password === password) {
      res.sendFile(path.join(__dirname, "public", "faculty-dashboard.html"));
    } else {
      res.status(401).send("❌ Invalid Faculty ID or Password");
    }
  } catch (err) {
    console.error("Faculty login error:", err);
    res.status(500).send("❌ Server error");
  }
});

// OD Submission
app.post("/submit-od", upload.single("file"), async (req, res) => {
  try {
    const { studentID, reason } = req.body;
    const filePath = req.file ? `/uploads/${req.file.filename}` : "";

    const od = new ODRequest({
      studentID,
      reason,
      filePath
    });

    await od.save();
    res.send("✅ OD submitted successfully.");
  } catch (err) {
    console.error(err);
    res.status(500).send("❌ Error submitting OD.");
  }
});
app.post('/submit-attendance', async (req, res) => {
  const attendance = req.body.attendance;

  // You can log, store, or process it here.
  console.log("Received attendance data:", attendance);

  // TODO: Save to DB or Excel, etc.

  res.json({ message: "✅ Attendance saved successfully!" });
});

// ✅ Auto alert route to send emails
app.post("/send-alerts", async (req, res) => {
  const lowAttendanceList = req.body;

  if (!Array.isArray(lowAttendanceList)) {
    return res.status(400).send("Invalid data format");
  }

  try {
    console.log("📧 Sending alerts to:");

    for (const student of lowAttendanceList) {
      console.log(`➡️ ${student.name} <${student.email}> - ${student.percentage}%`);

      await sendLowAttendanceEmail(student.name, student.email, student.percentage)
        .then(info => console.log(`✅ Email sent to ${student.email}:`, info.response))
        .catch(err => {
          console.error(`❌ Failed to send email to ${student.email}`);
          console.error(err);
        });
    }

    console.log("✅ All emails processed!");
    res.status(200).send("Emails sent");
  } catch (error) {
    console.error("❌ Route-level failure:");
    console.error(error);
    res.status(500).send("Failed to send alert emails");
  }
});



// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
