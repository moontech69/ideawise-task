# Media Upload Mobile App

React Native mobile application for uploading media files with chunked upload support, camera integration, and background upload capabilities.

## Features

### Core Features
- **File Selection**: Native file picker and camera integration
- **Camera Capture**: Direct photo/video capture with permission management
- **Chunked Upload**: 1MB chunks with concurrent upload support (max 3 parallel)
- **Upload Management**: Pause, resume, and cancel operations
- **Progress Tracking**: Real-time upload progress with retry mechanism
- **Background Upload**: ⚠️ Currently disabled (deprecated package) - uploads pause when app is backgrounded
- **Upload History**: Local storage of upload history with AsyncStorage

### Mobile-Specific Features
- **Native File Picker**: Integration with device file system
- **Camera Integration**: Direct camera access for photo/video capture
- **Permission Management**: Automatic handling of camera/storage permissions
- **Background Processing**: ⚠️ Not currently supported (deprecated package)
- **Offline Support**: Resume uploads when connection is restored

## Technology Stack

- **React Native**: 0.73.0
- **TypeScript**: 4.8.4
- **React Native Image Picker**: Camera and gallery access
- **React Native Document Picker**: File system access
- **React Native FS**: File system operations
- **React Native Permissions**: Permission management
- **React Native Async Storage**: Local data persistence
- **Axios**: HTTP client for API communication
- **Crypto-JS**: MD5 hash calculation

## Project Structure

```
src/
├── components/           # Reusable UI components
│   ├── CameraCapture.tsx    # Camera integration component
│   ├── FilePicker.tsx       # File picker component
│   ├── FilePreview.tsx      # File preview component
│   └── UploadProgress.tsx   # Upload progress component
├── screens/             # Screen components
│   └── UploadScreen.tsx     # Main upload screen
├── services/            # Business logic services
│   ├── uploadService.ts     # Upload management service
│   └── permissionService.ts # Permission handling service
├── types/               # TypeScript type definitions
│   └── index.ts             # Shared type definitions
└── App.tsx              # Main app component
```

## Installation

### Prerequisites
- Node.js 16+
- React Native development environment
- Android Studio (for Android)
- Xcode (for iOS)

### Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **iOS Setup**:
   ```bash
   cd ios && pod install && cd ..
   ```

3. **Android Setup**:
   - Ensure Android SDK is installed
   - Configure environment variables

### Running the App

1. **Start Metro bundler**:
   ```bash
   npm start
   ```

2. **Run on Android**:
   ```bash
   npm run android
   ```

3. **Run on iOS**:
   ```bash
   npm run ios
   ```

## Configuration

### API Configuration
Create a `.env` file in the root directory (copy from `.env.example`):
```bash
cp .env.example .env
```

Then update the API base URL in `.env`:
```
API_BASE_URL=http://10.0.2.2:8000/api/upload
```

**Note**: 
- For Android emulator: use `10.0.2.2` instead of `localhost`
- For iOS simulator: use `localhost` or `127.0.0.1`
- For real devices: use your computer's IP address (e.g., `192.168.1.100`)
- For production: use your actual backend domain

### Upload Configuration
Modify upload settings in `src/services/uploadService.ts`:
```typescript
const CHUNK_SIZE = 1024 * 1024; // 1MB chunks
const MAX_CONCURRENT_UPLOADS = 3;
const MAX_RETRIES = 3;
```

## Permissions

### iOS (Info.plist)
```xml
<key>NSCameraUsageDescription</key>
<string>This app needs camera access to capture photos and videos</string>
<key>NSPhotoLibraryUsageDescription</key>
<string>This app needs photo library access to select media files</string>
<key>NSMicrophoneUsageDescription</key>
<string>This app needs microphone access to record videos</string>
```

### Android (AndroidManifest.xml)
```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" />
<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
```

## Usage

### Basic Upload Flow
1. **Select Files**: Use camera capture or file picker
2. **Preview**: Review selected files before upload
3. **Upload**: Start chunked upload with progress tracking
4. **Monitor**: Track upload progress with pause/resume/cancel options
5. **History**: View completed uploads in history section

### Camera Capture
```typescript
<CameraCapture
  onFilesSelected={handleFilesSelected}
  mediaType="mixed" // 'photo', 'video', or 'mixed'
  maxFiles={10}
  disabled={isUploading}
/>
```

### File Picker
```typescript
<FilePicker
  onFilesSelected={handleFilesSelected}
  allowMultiple={true}
  maxFiles={10}
  acceptedTypes={['image/*', 'video/*']}
/>
```

## Testing

### Run Tests
```bash
npm test
```

### Run Tests with Coverage
```bash
npm test -- --coverage
```

### Test Configuration
- **Coverage Threshold**: 85% for branches, functions, lines, and statements
- **Test Framework**: Jest with React Native preset
- **Mocked Dependencies**: All native modules are mocked for testing

## Build

### Android APK
```bash
cd android && ./gradlew assembleRelease
```

### iOS Archive
```bash
cd ios && xcodebuild archive -workspace MediaUpload.xcworkspace -scheme MediaUpload
```

## Features Implementation

### Chunked Upload
- Files are split into 1MB chunks
- Parallel upload of up to 3 chunks
- Automatic retry with exponential backoff
- Resume capability for interrupted uploads

### Background Upload
- Continues uploads when app is backgrounded
- Automatic resume on app foreground
- Persistent upload state management

### Permission Management
- Automatic permission requests
- Graceful handling of denied permissions
- Settings redirect for blocked permissions

### Error Handling
- Network error recovery
- File validation (size, type)
- User-friendly error messages
- Retry mechanism with backoff

## API Integration

The mobile app integrates with the PHP/Symfony backend API:

- **POST /api/upload/initiate**: Start upload session
- **POST /api/upload/chunk**: Upload file chunk
- **POST /api/upload/finalize**: Complete upload
- **GET /api/upload/status/{uploadId}**: Check upload status
- **DELETE /api/upload/cancel/{uploadId}**: Cancel upload

## Performance Considerations

- **Memory Management**: Efficient file chunk reading
- **Battery Optimization**: Background job scheduling
- **Network Efficiency**: Concurrent chunk uploads
- **Storage Management**: Automatic cleanup of temporary files

## Security

- **File Validation**: Type and size validation
- **Permission Checks**: Runtime permission verification
- **Secure Storage**: Encrypted local storage for sensitive data
- **Network Security**: HTTPS communication with backend

## Troubleshooting

### Common Issues

1. **Permission Denied**: Check app permissions in device settings
2. **Upload Failures**: Verify network connection and API endpoint
3. **Camera Not Working**: Ensure camera permissions are granted
4. **File Not Found**: Check file picker implementation and storage access

### Debug Mode
Enable debug logging by setting:
```typescript
const DEBUG_MODE = true;
```

## Contributing

1. Follow React Native and TypeScript best practices
2. Maintain test coverage above 85%
3. Update documentation for new features
4. Test on both iOS and Android platforms

## License

MIT License - see LICENSE file for details