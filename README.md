# Media File Upload System

A comprehensive cross-platform media file upload solution supporting both web and mobile platforms with robust file handling capabilities.

## Features

### Core Features
- **Multi-platform Support**: Web (React) and Mobile (React Native)
- **Chunked Upload**: 1MB chunks with parallel processing (max 3 concurrent)
- **File Management**: Support for images and videos with validation
- **Progress Tracking**: Real-time upload progress with pause/resume/cancel
- **Automatic Retry**: Exponential backoff with max 3 retries
- **File Deduplication**: MD5 checksum-based duplicate detection

### Web-Specific Features
- Drag-and-drop upload interface
- Responsive design (desktop/tablet compatible)
- Local storage for upload history

### Mobile-Specific Features
- Native file picker integration
- Direct camera upload
- Background upload support
- Permission management

### Backend Features
- PHP/Symfony 6 RESTful API
- Chunked file reassembly
- Magic number file type validation
- Automatic cleanup mechanisms
- Redis-based upload state tracking

## 🛠️ Quick Start

### Prerequisites
- PHP 8.1+
- Composer
- Node.js 18+
- Redis (for advanced features)

### Installation

1. **Backend Setup**
```bash
cd backend
composer install
php bin/console doctrine:database:create
symfony server:start
```

2. **Web Frontend Setup**
```bash
cd web-frontend
npm install
# Configure environment variables
cp .env.example .env
# Edit .env and set REACT_APP_API_BASE_URL to your backend URL
npm start
```

3. **Mobile App Setup**
```bash
cd mobile-app
npm install
# Configure environment variables
cp .env.example .env
# Edit .env and set API_BASE_URL to your backend URL
# For Android emulator: use 10.0.2.2 instead of localhost
# For iOS simulator: use localhost

# For iso
cd ios
pod install
cd ..

npx react-native start
```

## Testing

```bash
# Backend tests
cd backend && php bin/phpunit

# Frontend tests
cd web-frontend && npm test

# Mobile tests
cd mobile-app && npm test
```

## Security

- File type validation (magic number detection)
- Upload rate limiting
- Malicious file detection
- Secure file storage with organized directory structure

## Performance

- First load time: <2s
- Chunk upload latency: <300ms
- File reassembly speed: ≥50MB/s
- Support for 100+ concurrent uploads