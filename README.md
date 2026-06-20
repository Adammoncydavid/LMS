# Offline-First Library Management System (LMS)

A production-ready, ultra-fast, and lightweight library management system built specifically for low-end hardware, schools, colleges, and institutional libraries. 

## 🚀 Features
- **Offline First**: Runs completely offline with a local database (`node:sqlite`). No internet connection required.
- **Lightning Fast Search**: Uses SQLite's Full-Text Search (FTS5) for instant retrieval across 100,000+ books and members.
- **Minimal Resource Usage**: Custom Vanilla JS frontend to ensure the app uses minimal RAM and opens instantly.
- **Comprehensive Workflow**:
  - Full catalog management with barcode label generation
  - Member tracking with dynamic fines and borrowing limits
  - Issue/Return workflow with waitlist reservations
  - Live inventory auditing for lost/damaged books
  - Analytical reports (Most borrowed, Fine Collections, etc.)
  - 1-Click Backup and Restore functionality

## 🛠 Tech Stack
- **Framework**: Electron (via `electron-vite`)
- **Backend**: Node.js
- **Database**: `node:sqlite` (Node 24 Built-in, no C++ compilation required!)
- **Frontend**: Custom Lightweight Vanilla JS & Vanilla CSS

## 💻 Getting Started

### Prerequisites
- Node.js 22.5.0 or higher (Node 24 recommended for built-in SQLite support)
- npm

### Installation
1. Clone the repository
   ```bash
   git clone https://github.com/yourusername/library-management-system.git
   cd library-management-system
   ```
2. Install dependencies
   ```bash
   npm install
   ```
3. Run in development mode
   ```bash
   npm run dev
   ```
*(Note: If you face issues downloading Electron, ensure your network doesn't block GitHub releases, or set up an Electron mirror before installing.)*

## 📦 Building for Production
To generate a standalone `.exe` installer for Windows:
```bash
npm run build:win
```

## 🔐 Default Credentials
- **Username**: `admin`
- **Password**: `admin`

## 📄 License
MIT
