const nodemailer = require('nodemailer');

const getTransporter = () => {
  // التحقق من وجود الإعدادات
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS || process.env.SMTP_USER === 'your_email@gmail.com') {
    console.log('⚠️ SMTP not configured. Emails will be logged to console only.');
    return null;
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_PORT == 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    tls: {
      rejectUnauthorized: false,
    },
    debug: false,
    logger: false,
  });
};

const sendCredentials = async (to, name, username, password, role) => {
  const subject = `Your ${role} account for Condor CSDS Platform`;
  
  const text = `Hello ${name},\n\nYour account has been created.\nUsername: ${username}\nPassword: ${password}\n\nPlease login at: ${process.env.FRONTEND_URL || 'http://localhost:3000'}/login\n\nChange your password after first login.`;
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Welcome to Condor CSDS</title>
      <style>
        body {
          margin: 0;
          padding: 0;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          background-color: #f4f7fc;
        }
        .container {
          max-width: 600px;
          margin: 0 auto;
          background-color: #ffffff;
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 10px 40px rgba(0,0,0,0.1);
        }
        .header {
          background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%);
          padding: 30px 20px;
          text-align: center;
        }
        .logo {
          max-width: 120px;
          margin-bottom: 15px;
        }
        .company-name {
          color: white;
          font-size: 24px;
          font-weight: bold;
          letter-spacing: 1px;
        }
        .company-sub {
          color: rgba(255,255,255,0.9);
          font-size: 14px;
          margin-top: 5px;
        }
        .content {
          padding: 40px 30px;
          background: white;
        }
        .greeting {
          font-size: 18px;
          color: #333;
          margin-bottom: 20px;
        }
        .credentials-box {
          background: #f8fafc;
          border-left: 4px solid #1e3a8a;
          padding: 20px;
          border-radius: 12px;
          margin: 25px 0;
        }
        .credential-item {
          margin: 12px 0;
          font-size: 15px;
        }
        .credential-label {
          font-weight: 600;
          color: #1e3a8a;
          min-width: 90px;
          display: inline-block;
        }
        .credential-value {
          color: #333;
          font-family: monospace;
          background: #eef2ff;
          padding: 4px 10px;
          border-radius: 6px;
        }
        .button {
          display: inline-block;
          background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%);
          color: white;
          text-decoration: none;
          padding: 12px 32px;
          border-radius: 50px;
          font-weight: 600;
          margin: 20px 0;
          transition: transform 0.2s;
        }
        .button:hover {
          transform: translateY(-2px);
        }
        .warning {
          background: #fef3c7;
          border-left: 4px solid #f59e0b;
          padding: 15px;
          border-radius: 8px;
          font-size: 13px;
          color: #92400e;
          margin: 20px 0;
        }
        .footer {
          background: #f1f5f9;
          padding: 20px;
          text-align: center;
          font-size: 12px;
          color: #64748b;
          border-top: 1px solid #e2e8f0;
        }
        .footer a {
          color: #1e3a8a;
          text-decoration: none;
        }
      </style>
    </head>
    <body style="margin: 0; padding: 20px; background-color: #f4f7fc;">
      <div class="container">
        <div class="header">
          <img src="https://i.ibb.co/DH9zBBCT/logocsds.png" alt="Condor CSDS" class="logo" style="max-width: 100px;" />
          <div class="company-name">CONDOR CSDS</div>
          <div class="company-sub">Smart Distribution Platform</div>
        </div>
        <div class="content">
          <div class="greeting">
            Hello <strong>${name}</strong>,
          </div>
          <p style="color: #555; line-height: 1.6;">
            Welcome to <strong>Condor CSDS Platform</strong>! Your account has been successfully created.
            Below are your login credentials:
          </p>
          <div class="credentials-box">
            <div class="credential-item">
              <span class="credential-label">📧 Email:</span>
              <span class="credential-value">${username}</span>
            </div>
            <div class="credential-item">
              <span class="credential-label">🔐 Password:</span>
              <span class="credential-value">${password}</span>
            </div>
            <div class="credential-item">
              <span class="credential-label">👤 Role:</span>
              <span class="credential-value">${role}</span>
            </div>
          </div>
          <div style="text-align: center;">
            <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/login" class="button">🔑 Login to Your Account</a>
          </div>
          <div class="warning">
            ⚠️ <strong>Important:</strong> For security reasons, please change your password after your first login.
          </div>
          <p style="color: #666; font-size: 14px; margin-top: 20px;">
            If you didn't request this account, please ignore this email or contact support.
          </p>
        </div>
        <div class="footer">
          <p>&copy; 2026 Condor CSDS Platform | Smart Supply Chain Management</p>
          <p>
            <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}">Visit Website</a> | 
            <a href="mailto:support@condorcsds.com">Contact Support</a>
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  const transporter = getTransporter();
  
  if (!transporter) {
    console.log(`📧 [DEV] Credentials for ${role} (${to}):\nUsername: ${username}\nPassword: ${password}`);
    return;
  }

  try {
    await transporter.verify();
    const info = await transporter.sendMail({
      from: `"Condor CSDS Platform" <${process.env.SMTP_USER}>`,
      to,
      subject,
      text,
      html,
    });
    console.log(`✅ Credentials email sent to ${to}`, info.messageId);
  } catch (err) {
    console.error(`❌ Failed to send email to ${to}:`, err.message);
    throw new Error('Failed to send email. Please check email server configuration.');
  }
};

const sendPasswordResetEmail = async (to, resetUrl) => {
  if (!resetUrl || resetUrl === 'undefined' || !resetUrl.startsWith('http')) {
    console.error(`❌ Invalid reset URL: ${resetUrl}`);
    throw new Error('Invalid reset URL. Please check FRONTEND_URL configuration.');
  }

  const subject = `Password Reset Request - Condor CSDS Platform`;
  
  const text = `Hello,\n\nYou requested to reset your password. Please click the link below to set a new password:\n\n${resetUrl}\n\nIf you did not request this, please ignore this email.\n\nThis link will expire in 1 hour.`;
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Password Reset - Condor CSDS</title>
      <style>
        body {
          margin: 0;
          padding: 0;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          background-color: #f4f7fc;
        }
        .container {
          max-width: 620px;
          margin: 20px auto;
          background-color: #ffffff;
          border-radius: 20px;
          overflow: hidden;
          box-shadow: 0 15px 50px rgba(0,0,0,0.12);
        }
        .header {
          background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%);
          padding: 35px 20px;
          text-align: center;
        }
        .logo {
          max-width: 110px;
          margin-bottom: 12px;
        }
        .company-name {
          color: white;
          font-size: 26px;
          font-weight: 700;
          letter-spacing: 1.5px;
        }
        .company-sub {
          color: rgba(255,255,255,0.95);
          font-size: 15px;
          margin-top: 6px;
        }
        .content {
          padding: 45px 40px;
          background: white;
        }
        .icon {
          font-size: 68px;
          margin-bottom: 20px;
        }
        .title {
          font-size: 24px;
          font-weight: 700;
          color: #1e3a8a;
          margin-bottom: 12px;
        }
        .message {
          font-size: 16px;
          color: #374151;
          line-height: 1.7;
        }
        .button-container {
          text-align: center;
          margin: 35px 0;
        }
        .button {
          display: inline-block;
          background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%);
          color: #ffffff !important;
          text-decoration: none;
          padding: 16px 40px;
          border-radius: 50px;
          font-size: 17px;
          font-weight: 600;
          box-shadow: 0 8px 25px rgba(37, 99, 235, 0.3);
          transition: all 0.3s ease;
        }
        .button:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 30px rgba(37, 99, 235, 0.4);
        }
        .link-box {
          background: #f8fafc;
          padding: 18px;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          word-break: break-all;
          font-family: monospace;
          font-size: 13.5px;
          color: #1e3a8a;
          margin: 25px 0;
        }
        .warning {
          background: #fefce8;
          border-left: 5px solid #eab308;
          padding: 16px 20px;
          border-radius: 10px;
          font-size: 14.5px;
          color: #854d0e;
          margin: 30px 0;
        }
        .footer {
          background: #f8fafc;
          padding: 25px;
          text-align: center;
          font-size: 13px;
          color: #64748b;
          border-top: 1px solid #e2e8f0;
        }
        .footer a {
          color: #1e40af;
          text-decoration: none;
        }
      </style>
    </head>
    <body style="margin: 0; padding: 20px; background-color: #f4f7fc;">
      <div class="container">
        <div class="header">
          <img src="https://i.ibb.co/DH9zBBCT/logocsds.png" alt="Condor CSDS" class="logo" />
          <div class="company-name">CONDOR CSDS</div>
          <div class="company-sub">Smart Distribution Platform</div>
        </div>

        <div class="content">
          <div style="text-align: center;">
            <div class="icon">🔐</div>
            <div class="title">Password Reset Request</div>
          </div>

          <p class="message">
            Hello,<br><br>
            We received a request to reset the password for your <strong>Condor CSDS Platform</strong> account.
          </p>

          <div class="button-container">
            <a href="${resetUrl}" class="button">
              Reset Password
            </a>
          </div>

          <div class="link-box">
            <strong>If the button doesn't work, copy this link:</strong><br>
            ${resetUrl}
          </div>

          <div class="warning">
            ⚠️ This link will expire in <strong>1 hour</strong> for security reasons.<br>
            If you did not request this password reset, please ignore this email or contact support immediately.
          </div>
        </div>

        <div class="footer">
          <p>&copy; 2026 Condor CSDS Platform | Smart Supply Chain Management</p>
          <p>
            <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}">Visit Platform</a> | 
            <a href="mailto:support@condorcsds.com">Contact Support</a>
          </p>
          <p style="margin-top: 12px;">
            Condor CSDS Platform - Bordj Bou Arréridj, Algeria
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  const transporter = getTransporter();

  if (!transporter) {
    console.log(`📧 [DEV] Password Reset Email to ${to}:\nLink: ${resetUrl}`);
    return;
  }

  try {
    await transporter.verify();
    const info = await transporter.sendMail({
      from: `"Condor CSDS Platform" <${process.env.SMTP_USER}>`,
      to,
      subject,
      text,
      html,
    });
    console.log(`✅ Password reset email sent to ${to}`, info.messageId);
  } catch (err) {
    console.error(`❌ Failed to send password reset email to ${to}:`, err.message);
    console.error('   SMTP User:', process.env.SMTP_USER);
    console.error('   SMTP Host:', process.env.SMTP_HOST);
    throw new Error('Failed to send email. Please check email server configuration.');
  }
};

module.exports = { sendCredentials, sendPasswordResetEmail };