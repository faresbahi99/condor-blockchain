const nodemailer = require('nodemailer');
const path = require('path');  // ← أضف هذا السطر
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function testEmail() {
  console.log('🔍 Testing SMTP with:');
  console.log('   Host:', process.env.SMTP_HOST);
  console.log('   Port:', process.env.SMTP_PORT);
  console.log('   User:', process.env.SMTP_USER);
  console.log('   Pass:', process.env.SMTP_PASS ? '✓ Set' : '✗ Missing');
  console.log('   Frontend URL:', process.env.FRONTEND_URL);
  console.log('');

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT),
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    tls: {
      rejectUnauthorized: false,
    },
    debug: true,
    logger: true,
  });

  try {
    await transporter.verify();
    console.log('✅ SMTP connection verified successfully!');
    
    const info = await transporter.sendMail({
      from: `"Condor CSDS" <${process.env.SMTP_USER}>`,
      to: 'fbahi6080@gmail.com',
      subject: 'SMTP Test - Please Ignore',
      text: 'If you receive this, your SMTP settings are working correctly!',
      html: '<h2>✅ SMTP Test Successful!</h2><p>Your email configuration is working properly.</p>',
    });
    
    console.log('✅ Email sent! Message ID:', info.messageId);
  } catch (error) {
    console.error('❌ SMTP Error:', error.message);
    console.error('Full error:', error);
  }
}

testEmail();