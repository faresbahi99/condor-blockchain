# Condor Blockchain Supply Chain Platform

A comprehensive supply chain management system integrating blockchain for immutable event logging, AI-based anomaly detection, and real-time analytics. Built for management, distributors, POS, and factory roles.

## 🚀 Features

- **Multi‑role Dashboard** (Management, Distributor, POS, Factory)
- **Order Management** with approval workflow
- **Inventory Tracking** (units with serial numbers)
- **Blockchain Ledger** for critical events (orders, payments, complaints, POS creation)
- **AI Insights**:
  - Order anomaly detection (Z‑score)
  - Complaint pattern analysis & severity scoring
  - Demand forecasting
  - Product lifecycle analysis
  - Dynamic pricing suggestions
- **Real‑time WebSocket notifications**
- **Exportable analytics & reports**

## 🛠️ Tech Stack

- **Backend**: Node.js, Express, MongoDB, Mongoose, WebSocket (Socket.io)
- **Frontend**: Next.js, React, Tailwind CSS, Chart.js
- **Blockchain**: Custom SHA‑256 chain stored in MongoDB (no PoW for efficiency)
- **AI**: Rule‑based statistical methods (Z‑score, moving average, sentiment keywords)

## 📦 Prerequisites

- Node.js (v18+)
- MongoDB (local or Atlas)
- npm or yarn

## 🔧 Installation

### 1. Clone the repository

```bash
git clone https://github.com/faresbahi99/condor-blockchain.git
cd condor-blockchain