export interface UploadProgress {
  uploadId: string;
  filename: string;
  progress: number;
  uploadedChunks: number;
  totalChunks: number;
  status: 'pending' | 'uploading' | 'paused' | 'completed' | 'error' | 'cancelled';
  error?: string;
  retryCount?: number;
}

export interface UploadResult {
  success: boolean;
  filename: string;
  filePath?: string;
  isDuplicate?: boolean;
  error?: string;
}

export interface FileInfo {
  uri: string;
  name: string;
  type: string;
  size: number;
}

export interface ChunkUploadResponse {
  success: boolean;
  chunkIndex: number;
  message?: string;
}

export interface InitiateUploadResponse {
  uploadId: string;
  chunkSize?: number;
  totalChunks?: number;
  existingChunks?: number[];
  isDuplicate?: boolean;
  existingFile?: string;
}

export interface FinalizeUploadResponse {
  success: boolean;
  filename: string;
  filePath: string;
  isDuplicate: boolean;
}

export interface UploadStatusResponse {
  uploadId: string;
  status: string;
  uploadedChunks: number[];
  totalChunks: number;
}

export interface PermissionStatus {
  camera: boolean;
  storage: boolean;
  microphone: boolean;
}

export interface CameraOptions {
  mediaType: 'photo' | 'video' | 'mixed';
  quality: number;
  maxWidth?: number;
  maxHeight?: number;
  includeBase64?: boolean;
}

export interface DocumentPickerOptions {
  type: string[];
  allowMultiSelection: boolean;
  copyTo?: 'cachesDirectory' | 'documentDirectory';
}