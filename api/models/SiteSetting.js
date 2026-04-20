const mongoose = require('mongoose');

const heroSlideSchema = new mongoose.Schema({
  image: { type: String, required: true },
  title: { type: String, required: true },
  subtitle: { type: String, required: true },
});

const featureSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  image: { type: String, required: true },
  alt: { type: String },
});

const howItWorksSchema = new mongoose.Schema({
  step: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  icon: { type: String, default: '📦' },
});

const contactSchema = new mongoose.Schema({
  address: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String, required: true },
  workingHours: { type: String, required: true },
  supportEmail: { type: String, required: true },
  mapCoordinates: {
    lat: { type: Number, default: 36.0733 },
    lng: { type: Number, default: 4.7639 },
    zoom: { type: Number, default: 13 },
  },
});

const siteSettingSchema = new mongoose.Schema({
  heroSlides: [heroSlideSchema],
  features: [featureSchema],
  howItWorks: [howItWorksSchema],
  contact: contactSchema,
  footer: {
    aboutText: { type: String, default: 'Empowering supply chains with blockchain and AI.' },
    copyright: { type: String },
    links: [{ name: String, url: String }],
  },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('SiteSetting', siteSettingSchema);