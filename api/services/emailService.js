const nodemailer = require('nodemailer');

const transporter = process.env.SMTP_USER && process.env.SMTP_PASS ? nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: process.env.SMTP_PORT || 587,
  secure: false,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
}) : null;

const sendCredentials = async (to, name, username, password, role) => {
  const subject = `Your ${role} account for Condor Platform`;
  const text = `Hello ${name},\n\nYour account has been created.\nUsername: ${username}\nPassword: ${password}\n\nPlease login at: ${process.env.FRONTEND_URL || 'http://localhost:3000'}/login\n\nChange your password after first login.`;

  if (!transporter) {
    console.log(`📧 [DEV] Credentials for ${role} (${to}):\nUsername: ${username}\nPassword: ${password}`);
    return;
  }

  try {
    await transporter.sendMail({
      from: `"Condor Platform" <${process.env.SMTP_USER}>`,
      to,
      subject,
      text,
    });
    console.log(`✅ Credentials email sent to ${to}`);
  } catch (err) {
    console.error(`❌ Failed to send email to ${to}:`, err.message);
  }
};

module.exports = { sendCredentials };