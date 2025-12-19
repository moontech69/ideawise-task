import { Platform } from 'react-native';
import axios, { AxiosProgressEvent, AxiosInstance } from 'axios';
import CryptoJS from 'crypto-js';
import RNFS from 'react-native-fs';
import AsyncStorage from '@react-native-async-storage/async-storage';
// NOTE: Background job support disabled - package deprecated
// import BackgroundJob from 'react-native-background-job';
import {
  UploadProgress,
  UploadResult,
  FileInfo,
  InitiateUploadResponse,
  ChunkUploadResponse,
  FinalizeUploadResponse,
  UploadStatusResponse
} from '../types';

let Config: any = null;
try {
  const configModule = require('react-native-config');
  Config = configModule.default || configModule;
} catch (e) {
}

const getDefaultApiUrl = (): string => {
  try {
    const os = Platform?.OS;
    console.log('[UploadService] Detected platform:', os);
    
    if (os === 'android') {
      const androidUrl = 'http://10.0.2.2:8000/api/upload';
      console.log('[UploadService] Using Android emulator URL:', androidUrl);
      return androidUrl;
    } else if (os === 'ios') {
      const iosUrl = 'http://localhost:8000/api/upload';
      console.log('[UploadService] Using iOS simulator URL:', iosUrl);
      return iosUrl;
    } else {
      const fallbackUrl = 'http://localhost:8000/api/upload';
      console.log('[UploadService] Using fallback URL:', fallbackUrl);
      return fallbackUrl;
    }
  } catch (e) {
    console.warn('[UploadService] Platform detection failed, using localhost:', e);
    return 'http://localhost:8000/api/upload';
  }
};

const getApiBaseUrl = (): string => {
  try {
    if (Config && typeof Config === 'object' && Config.API_BASE_URL) {
      return String(Config.API_BASE_URL);
    }
  } catch (e) {
    console.warn('Error accessing Config.API_BASE_URL, using default');
  }
  return getDefaultApiUrl();
};

const CHUNK_SIZE = 1024 * 1024; // 1MB
const MAX_CONCURRENT_UPLOADS = 3;
const MAX_RETRIES = 3;

class MobileUploadService {
  private activeUploads = new Map<string, UploadProgress>();
  private uploadQueue: FileInfo[] = [];
  private concurrentUploads = 0;
  
  private getApiUrl(): string {
    const currentOs = Platform?.OS;
    console.log('[UploadService.getApiUrl] Current platform:', currentOs);
    
    try {
      if (Config && typeof Config === 'object' && Config.API_BASE_URL) {
        const configUrl = String(Config.API_BASE_URL);
        console.log('[UploadService.getApiUrl] Using Config URL:', configUrl);
        return configUrl;
      }
    } catch (e) {
    }
    
    if (currentOs === 'android') {
      const url = 'http://10.0.2.2:8000/api/upload';
      console.log('[UploadService.getApiUrl] Using Android URL:', url);
      return url;
    } else {
      const url = 'http://localhost:8000/api/upload';
      console.log('[UploadService.getApiUrl] Using iOS/fallback URL:', url);
      return url;
    }
  }

  private async calculateMD5(filePath: string): Promise<string> {
    try {
      let normalizedPath = filePath;
      
      if (filePath.startsWith('file://')) {
        normalizedPath = filePath.replace('file://', '');
      }
      
      const fileData = await RNFS.readFile(normalizedPath, 'base64');
      return CryptoJS.MD5(CryptoJS.enc.Base64.parse(fileData)).toString();
    } catch (error: any) {
      console.error('Error calculating MD5:', error);
      console.error('File path:', filePath);
      throw new Error(`Failed to calculate file hash: ${error.message || error}`);
    }
  }

  private async readFileChunk(filePath: string, start: number, end: number): Promise<string> {
    try {
      let normalizedPath = filePath;
      
      if (normalizedPath.startsWith('file://')) {
        normalizedPath = normalizedPath.replace('file://', '');
      }
      
      const chunk = await RNFS.read(normalizedPath, end - start, start, 'base64');
      return chunk;
    } catch (error: any) {
      console.error('Error reading file chunk:', error);
      console.error('File path:', filePath);
      console.error('Start:', start, 'End:', end);
      throw new Error(`Failed to read file chunk: ${error.message || error}`);
    }
  }

  private async initiateUpload(file: FileInfo): Promise<InitiateUploadResponse> {
    console.log('[UploadService] initiateUpload called:', {
      filename: file.name,
      fileSize: file.size,
      mimeType: file.type,
      uri: file.uri
    });

    try {
      console.log('[UploadService] Calculating MD5 hash...');
      const md5Hash = await this.calculateMD5(file.uri);
      console.log('[UploadService] MD5 hash calculated:', md5Hash);
      
      let normalizedFileType = file.type;
      if (normalizedFileType === 'image/jpg') {
        normalizedFileType = 'image/jpeg';
        console.log('[UploadService] Normalized MIME type from image/jpg to image/jpeg');
      }
      
      const requestPayload = {
        filename: file.name,
        fileSize: file.size,
        fileType: normalizedFileType,
        md5Hash
      };
      console.log('[UploadService] Request payload:', requestPayload);
      
      const apiUrl = this.getApiUrl();
      const initiateUrl = `${apiUrl}/initiate`;
      
      console.log('[UploadService] Sending initiate request to:', initiateUrl);
      console.log('[UploadService] Runtime API URL:', apiUrl);
      console.log('[UploadService] Platform.OS at request time:', Platform?.OS);
      
      const response = await axios.post(initiateUrl, requestPayload, {
        timeout: 30000, // 30 second timeout for initiate
        validateStatus: (status) => status < 500, // Don't throw on 4xx errors
      });
      console.log('[UploadService] Initiate response received:', response.data);

      if (!response.data || !response.data.uploadId) {
        console.error('[UploadService] Invalid initiate response:', response.data);
        throw new Error('Invalid response from server: missing uploadId');
      }

    return response.data;
    } catch (error: any) {
      console.error('[UploadService] initiateUpload error:', {
        error: error,
        errorMessage: error?.message,
        errorResponse: error?.response?.data,
        errorStatus: error?.response?.status,
        errorStack: error?.stack
      });
      
      if (error?.response) {
        const errorMsg = error.response.data?.error || error.response.data?.message || `Server error: ${error.response.status}`;
        throw new Error(`Failed to initiate upload: ${errorMsg}`);
      } else if (error?.request) {
        throw new Error('Failed to initiate upload: No response from server. Check if backend is running.');
      } else {
        throw new Error(`Failed to initiate upload: ${error?.message || String(error)}`);
      }
    }
  }

  private async uploadChunk(
    uploadId: string,
    chunkIndex: number,
    chunkBase64: string,
    onProgress?: (progress: number) => void
  ): Promise<ChunkUploadResponse> {
    console.log(`[UploadService] Uploading chunk ${chunkIndex} for upload ${uploadId}, size: ${chunkBase64.length} chars`);
    const tempChunkPath = `${RNFS.CachesDirectoryPath}/chunk_${uploadId}_${chunkIndex}.tmp`;
    
    try {
      await RNFS.writeFile(tempChunkPath, chunkBase64, 'base64');
      
    const formData = new FormData();
    formData.append('uploadId', uploadId);
    formData.append('chunkIndex', chunkIndex.toString());
      formData.append('chunk', {
        uri: Platform.OS === 'android' ? `file://${tempChunkPath}` : tempChunkPath,
        type: 'application/octet-stream',
        name: `chunk_${chunkIndex}`,
      } as any);

      try {
        const apiUrl = this.getApiUrl();
        const response = await axios.post(`${apiUrl}/chunk`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent: AxiosProgressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = (progressEvent.loaded / progressEvent.total) * 100;
          onProgress(progress);
        }
      },
          timeout: 30000, // 30 second timeout
        });

        console.log(`[UploadService] Chunk ${chunkIndex} uploaded successfully:`, response.data);

        try {
          await RNFS.unlink(tempChunkPath);
        } catch (cleanupError) {
          console.warn('[UploadService] Failed to cleanup temp chunk file:', cleanupError);
        }

    return response.data;
      } catch (uploadError: any) {
        try {
          await RNFS.unlink(tempChunkPath);
        } catch (cleanupError) {
        }
        
        console.error(`[UploadService] Chunk ${chunkIndex} upload failed:`, {
          error: uploadError,
          errorMessage: uploadError?.message,
          errorResponse: uploadError?.response?.data,
          errorStatus: uploadError?.response?.status
        });
        
        if (uploadError?.response) {
          throw new Error(`Chunk upload failed: ${uploadError.response.data?.error || uploadError.response.statusText || `Server error ${uploadError.response.status}`}`);
        } else if (uploadError?.request) {
          throw new Error('Chunk upload failed: No response from server');
        } else {
          throw new Error(`Chunk upload failed: ${uploadError?.message || String(uploadError)}`);
        }
      }
    } catch (error) {
      try {
        await RNFS.unlink(tempChunkPath);
      } catch (cleanupError) {
      }
      throw error;
    }
  }

  private async finalizeUpload(uploadId: string): Promise<FinalizeUploadResponse> {
    console.log('[UploadService] Finalizing upload:', uploadId);
    
    try {
      const apiUrl = this.getApiUrl();
      const response = await axios.post(`${apiUrl}/finalize`, {
      uploadId
      }, {
        timeout: 30000 // 30 second timeout
    });

      console.log('[UploadService] Finalize response:', response.data);
    return response.data;
    } catch (error: any) {
      console.error('[UploadService] Finalize upload failed:', {
        uploadId,
        error: error,
        errorMessage: error?.message,
        errorResponse: error?.response?.data,
        errorStatus: error?.response?.status
      });
      
      if (error?.response) {
        throw new Error(`Finalize failed: ${error.response.data?.error || error.response.statusText || `Server error ${error.response.status}`}`);
      } else if (error?.request) {
        throw new Error('Finalize failed: No response from server');
      } else {
        throw new Error(`Finalize failed: ${error?.message || String(error)}`);
      }
    }
  }

  private async getUploadStatus(uploadId: string): Promise<UploadStatusResponse> {
    try {
      const apiUrl = this.getApiUrl();
      const response = await axios.get(`${apiUrl}/status/${uploadId}`, {
        timeout: 10000 // 10 second timeout
      });
    return response.data;
    } catch (error: any) {
      console.error('[UploadService] Get upload status failed:', {
        uploadId,
        error: error?.message,
        errorStatus: error?.response?.status
      });
      return {
        uploadId,
        status: 'unknown',
        uploadedChunks: [],
        totalChunks: 0
      };
    }
  }

  async cancelUpload(uploadId: string): Promise<void> {
    try {
      const apiUrl = this.getApiUrl();
      await axios.delete(`${apiUrl}/cancel/${uploadId}`);
      this.activeUploads.delete(uploadId);
      this.concurrentUploads--;
      this.processQueue();
    } catch (error) {
      console.error('Error cancelling upload:', error);
      throw error;
    }
  }

  async pauseUpload(uploadId: string): Promise<void> {
    const upload = this.activeUploads.get(uploadId);
    if (upload) {
      upload.status = 'paused';
      this.activeUploads.set(uploadId, upload);
      this.concurrentUploads--;
      this.processQueue();
    }
  }

  async resumeUpload(uploadId: string): Promise<void> {
    const upload = this.activeUploads.get(uploadId);
    if (upload && upload.status === 'paused') {
      upload.status = 'pending';
      this.activeUploads.set(uploadId, upload);
      this.processQueue();
    }
  }

  async uploadFile(
    file: FileInfo,
    onProgress?: (progress: UploadProgress) => void,
    onComplete?: (result: UploadResult) => void,
    onError?: (error: string) => void
  ): Promise<void> {
    console.log('[UploadService] uploadFile called:', {
      filename: file.name,
      size: file.size,
      type: file.type,
      uri: file.uri
    });

    try {
      let fileUri = file.uri;
      
      console.log('[UploadService] Processing file URI:', fileUri);
      
      if (fileUri.startsWith('content://')) {
        console.log('[UploadService] Using content URI:', fileUri);
      } else if (fileUri.startsWith('file://')) {
        fileUri = fileUri.replace('file://', '');
        console.log('[UploadService] Normalized file URI:', fileUri);
        
        try {
          const fileExists = await RNFS.exists(fileUri);
          console.log('[UploadService] File exists check:', fileExists);
          if (!fileExists) {
            throw new Error(`File not found at: ${fileUri}`);
          }
        } catch (existsError: any) {
          console.error('[UploadService] File exists check failed:', existsError);
          if (file.uri !== fileUri) {
            const originalExists = await RNFS.exists(file.uri.replace('file://', ''));
            if (!originalExists) {
              const errorMsg = `File not found: ${file.name} (${fileUri})`;
              console.error('[UploadService]', errorMsg);
              throw new Error(errorMsg);
            }
          } else {
            const errorMsg = `File not found: ${file.name} (${fileUri})`;
            console.error('[UploadService]', errorMsg);
            throw new Error(errorMsg);
          }
        }
      } else {
        console.log('[UploadService] Using regular file path:', fileUri);
        try {
          const fileExists = await RNFS.exists(fileUri);
          console.log('[UploadService] File exists check:', fileExists);
      if (!fileExists) {
            throw new Error(`File not found: ${file.name} (${fileUri})`);
          }
        } catch (existsError: any) {
          console.error('[UploadService] File exists check failed:', existsError);
          throw new Error(`File not found: ${file.name} (${fileUri})`);
      }
      }

      const fileToUpload = { ...file, uri: fileUri };
      console.log('[UploadService] File normalized, initiating upload...');

      let initResponse: InitiateUploadResponse;
      try {
        initResponse = await this.initiateUpload(fileToUpload);
        console.log('[UploadService] Upload initiated successfully:', {
          uploadId: initResponse.uploadId,
          totalChunks: initResponse.totalChunks,
          chunkSize: initResponse.chunkSize
        });
      } catch (initError: any) {
        console.error('[UploadService] Initiate upload failed:', {
          error: initError,
          message: initError?.message,
          stack: initError?.stack
        });
        throw new Error(`Failed to initiate upload: ${initError?.message || String(initError)}`);
      }

      if (initResponse.isDuplicate) {
        console.log('[UploadService] File is duplicate, skipping upload:', {
          filename: file.name,
          existingFile: initResponse.existingFile
        });
        
        if (onComplete) {
          onComplete({
            success: true,
            filename: file.name,
            filePath: initResponse.existingFile || '',
            isDuplicate: true
          });
        }
        
        try {
          await this.saveUploadHistory({
            filename: file.name,
            status: 'completed',
            timestamp: Date.now(),
            filePath: initResponse.existingFile || '',
            isDuplicate: true
          });
        } catch (historyError) {
          console.error('[UploadService] Failed to save duplicate to history:', historyError);
        }
        
        return;
      }

      const { uploadId, chunkSize, totalChunks, existingChunks = [] } = initResponse;

      if (!chunkSize || !totalChunks) {
        throw new Error('Invalid initiate response: missing chunkSize or totalChunks');
      }

      const uploadProgress: UploadProgress = {
        uploadId,
        filename: file.name,
        progress: 0,
        uploadedChunks: existingChunks.length,
        totalChunks,
        status: 'pending',
        retryCount: 0
      };

      this.activeUploads.set(uploadId, uploadProgress);
      console.log('[UploadService] Upload progress created:', uploadProgress);

      if (this.concurrentUploads >= MAX_CONCURRENT_UPLOADS) {
        console.log('[UploadService] Max concurrent uploads reached, adding to queue');
        this.uploadQueue.push(file);
        return;
      }

      console.log('[UploadService] Starting upload processing...');
      this.concurrentUploads++;
      await this.processUpload(fileToUpload, uploadProgress, onProgress, onComplete, onError);
      console.log('[UploadService] Upload processing completed');

    } catch (error: any) {
      console.error('[UploadService] uploadFile error:', {
        filename: file.name,
        error: error,
        errorMessage: error?.message,
        errorStack: error?.stack,
        errorType: typeof error
      });
      
      const errorMessage = error?.message || error?.toString() || 'Upload failed';
      
      if (onError) {
        onError(errorMessage);
      } else {
        throw error;
      }
    }
  }

  private async processUpload(
    file: FileInfo,
    uploadProgress: UploadProgress,
    onProgress?: (progress: UploadProgress) => void,
    onComplete?: (result: UploadResult) => void,
    onError?: (error: string) => void
  ): Promise<void> {
    const { uploadId, totalChunks } = uploadProgress;

    try {
      uploadProgress.status = 'uploading';
      this.activeUploads.set(uploadId, uploadProgress);

      const statusResponse = await this.getUploadStatus(uploadId);
      
      let existingChunksArray: number[] = [];
      if (statusResponse && statusResponse.uploadedChunks) {
        if (Array.isArray(statusResponse.uploadedChunks)) {
          existingChunksArray = statusResponse.uploadedChunks;
        } else {
          console.warn('[UploadService] uploadedChunks is not an array:', statusResponse.uploadedChunks);
          existingChunksArray = [];
        }
      }
      const existingChunks = new Set<number>(existingChunksArray);

      for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
        const currentUpload = this.activeUploads.get(uploadId);
        if (!currentUpload || currentUpload.status === 'paused' || currentUpload.status === 'cancelled') {
          return;
        }

        if (existingChunks.has(chunkIndex)) {
          uploadProgress.uploadedChunks++;
          uploadProgress.progress = (uploadProgress.uploadedChunks / totalChunks) * 100;
          this.activeUploads.set(uploadId, uploadProgress);
          if (onProgress) onProgress(uploadProgress);
          continue;
        }

        let retryCount = 0;
        let chunkUploaded = false;

        while (retryCount < MAX_RETRIES && !chunkUploaded) {
          try {
            const start = chunkIndex * CHUNK_SIZE;
            const end = Math.min(start + CHUNK_SIZE, file.size);
            const chunkData = await this.readFileChunk(file.uri, start, end);

            await this.uploadChunk(uploadId, chunkIndex, chunkData);
            chunkUploaded = true;

            uploadProgress.uploadedChunks++;
            uploadProgress.progress = (uploadProgress.uploadedChunks / totalChunks) * 100;
            this.activeUploads.set(uploadId, uploadProgress);

            if (onProgress) onProgress(uploadProgress);

          } catch (error: any) {
            const errorMessage = error?.message || String(error);
            const isReactError = errorMessage.includes('Text strings must be rendered') || 
                               errorMessage.includes('rendered within a') ||
                               errorMessage.includes('React render');
            
            if (isReactError) {
              console.warn(`[UploadService] UI rendering error during chunk upload (not retrying):`, errorMessage);
              chunkUploaded = true;
              continue;
            }
            
            retryCount++;
            console.warn(`[UploadService] Chunk ${chunkIndex} upload failed (attempt ${retryCount}/${MAX_RETRIES}):`, {
              error: errorMessage,
              uploadId,
              chunkIndex
            });
            
            if (retryCount < MAX_RETRIES) {
              const delay = Math.pow(2, retryCount) * 1000;
              console.log(`[UploadService] Retrying chunk ${chunkIndex} in ${delay}ms...`);
              await new Promise(resolve => setTimeout(resolve, delay));
            } else {
              console.error(`[UploadService] Chunk ${chunkIndex} failed after ${MAX_RETRIES} retries`);
              throw error;
            }
          }
        }

        if (!chunkUploaded) {
          throw new Error(`Failed to upload chunk ${chunkIndex} after ${MAX_RETRIES} retries`);
        }
      }

      console.log('[UploadService] All chunks uploaded, finalizing...');
      const finalizeResponse = await this.finalizeUpload(uploadId);
      console.log('[UploadService] Upload finalized:', finalizeResponse);

      uploadProgress.status = 'completed';
      uploadProgress.progress = 100;
      this.activeUploads.set(uploadId, uploadProgress);

      if (onProgress) {
        onProgress(uploadProgress);
      }

      if (onComplete) {
        onComplete({
          success: true,
          filename: finalizeResponse.filename,
          filePath: finalizeResponse.filePath,
          isDuplicate: finalizeResponse.isDuplicate
        });
      }

      try {
      await this.saveUploadHistory({
        filename: finalizeResponse.filename,
        status: 'completed',
        timestamp: Date.now(),
        filePath: finalizeResponse.filePath
      });
      } catch (historyError) {
        console.error('[UploadService] Failed to save to history:', historyError);
      }

    } catch (error: any) {
      console.error('[UploadService] processUpload error:', {
        uploadId,
        filename: file.name,
        error: error,
        errorMessage: error?.message,
        errorStack: error?.stack,
        errorType: typeof error
      });

      uploadProgress.status = 'error';
      const errorMessage = error?.message ? String(error.message) : (error ? String(error) : 'Upload failed');
      uploadProgress.error = errorMessage;
      this.activeUploads.set(uploadId, uploadProgress);

      if (onProgress) {
        onProgress(uploadProgress);
      }

      if (onError) {
        onError(error?.message || String(error) || 'Upload failed');
      }

      try {
      await this.saveUploadHistory({
        filename: file.name,
        status: 'error',
        timestamp: Date.now(),
          error: error?.message || String(error)
      });
      } catch (historyError) {
        console.error('[UploadService] Failed to save error to history:', historyError);
      }

    } finally {
      console.log('[UploadService] Cleaning up upload:', uploadId);
      this.concurrentUploads--;
      this.activeUploads.delete(uploadId);
      this.processQueue();
    }
  }

  private async processQueue(): Promise<void> {
    if (this.uploadQueue.length > 0 && this.concurrentUploads < MAX_CONCURRENT_UPLOADS) {
      const file = this.uploadQueue.shift();
      if (file) {
        this.uploadFile(file);
      }
    }
  }

  getActiveUploads(): UploadProgress[] {
    return Array.from(this.activeUploads.values());
  }

  startBackgroundUpload(): void {
  }

  stopBackgroundUpload(): void {
  }

  async saveUploadHistory(upload: any): Promise<void> {
    try {
      const history = await this.getUploadHistory();
      history.unshift({
        ...upload,
        timestamp: Date.now()
      });
      
      const trimmedHistory = history.slice(0, 50);
      await AsyncStorage.setItem('uploadHistory', JSON.stringify(trimmedHistory));
    } catch (error) {
      console.error('Error saving upload history:', error);
    }
  }

  async getUploadHistory(): Promise<any[]> {
    try {
      const history = await AsyncStorage.getItem('uploadHistory');
      return history ? JSON.parse(history) : [];
    } catch (error) {
      console.error('Error getting upload history:', error);
      return [];
    }
  }

  async clearUploadHistory(): Promise<void> {
    try {
      await AsyncStorage.removeItem('uploadHistory');
    } catch (error) {
      console.error('Error clearing upload history:', error);
    }
  }

  async resumeIncompleteUploads(): Promise<void> {
    try {
      const incompleteUploads = await AsyncStorage.getItem('incompleteUploads');
      if (incompleteUploads) {
        const uploads = JSON.parse(incompleteUploads);
        for (const upload of uploads) {
          this.resumeUpload(upload.uploadId);
        }
      }
    } catch (error) {
      console.error('Error resuming incomplete uploads:', error);
    }
  }
}

export const uploadService = new MobileUploadService();
export default uploadService;