import uploadService from '../uploadService';
import axios from 'axios';
import RNFS from 'react-native-fs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FileInfo } from '../../types';

// Mock dependencies
const mockAxiosPost = jest.fn();
const mockAxiosGet = jest.fn();
const mockAxiosDelete = jest.fn();

jest.mock('axios', () => ({
  default: {
    post: (...args: any[]) => mockAxiosPost(...args),
    get: (...args: any[]) => mockAxiosGet(...args),
    delete: (...args: any[]) => mockAxiosDelete(...args),
  },
  __esModule: true,
}));

jest.mock('react-native-fs');
jest.mock('@react-native-async-storage/async-storage');
jest.mock('crypto-js', () => ({
  MD5: jest.fn(() => ({
    toString: jest.fn(() => 'mocked-md5-hash'),
    enc: {
      Base64: {
        parse: jest.fn(() => 'parsed'),
      },
    },
  })),
  enc: {
    Base64: {
      parse: jest.fn(() => 'parsed'),
    },
  },
}));

const mockedRNFS = RNFS as jest.Mocked<typeof RNFS>;
const mockedAsyncStorage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

describe('MobileUploadService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset service state
    (uploadService as any).activeUploads.clear();
    (uploadService as any).uploadQueue = [];
    (uploadService as any).concurrentUploads = 0;

    // Default mocks
    mockAxiosPost.mockResolvedValue({ data: {} });
    mockAxiosGet.mockResolvedValue({ data: {} });
    mockAxiosDelete.mockResolvedValue({ data: {} });
    mockedRNFS.exists.mockResolvedValue(true);
    mockedRNFS.readFile.mockResolvedValue('base64data');
    mockedRNFS.read.mockResolvedValue('base64chunk');
    mockedRNFS.writeFile.mockResolvedValue();
    mockedRNFS.unlink.mockResolvedValue();
    mockedAsyncStorage.getItem.mockResolvedValue(null);
    mockedAsyncStorage.setItem.mockResolvedValue();
  });

  describe('getActiveUploads', () => {
    it('should return empty array when no active uploads', () => {
      const uploads = uploadService.getActiveUploads();
      expect(uploads).toEqual([]);
    });

    it('should return active uploads', () => {
      const mockUpload = {
        uploadId: 'test-123',
        filename: 'test.jpg',
        progress: 50,
        uploadedChunks: 2,
        totalChunks: 4,
        status: 'uploading' as const,
        retryCount: 0,
      };

      (uploadService as any).activeUploads.set('test-123', mockUpload);
      const uploads = uploadService.getActiveUploads();

      expect(uploads).toHaveLength(1);
      expect(uploads[0]).toEqual(mockUpload);
    });
  });

  describe('cancelUpload', () => {
    it('should cancel upload successfully', async () => {
      mockAxiosDelete.mockResolvedValue({ data: {} });

      const mockUpload = {
        uploadId: 'test-cancel-123',
        filename: 'test.jpg',
        progress: 50,
        uploadedChunks: 2,
        totalChunks: 4,
        status: 'uploading' as const,
        retryCount: 0,
      };

      (uploadService as any).activeUploads.set('test-cancel-123', mockUpload);
      
      await uploadService.cancelUpload('test-cancel-123');

      expect(mockAxiosDelete).toHaveBeenCalledWith(
        expect.stringContaining('/cancel/test-cancel-123')
      );
      expect((uploadService as any).activeUploads.has('test-cancel-123')).toBeFalsy();
    });
  });

  describe('pauseUpload', () => {
    it('should pause upload', () => {
      const mockUpload = {
        uploadId: 'test-pause-123',
        filename: 'test.jpg',
        progress: 50,
        uploadedChunks: 2,
        totalChunks: 4,
        status: 'uploading' as const,
        retryCount: 0,
      };

      (uploadService as any).activeUploads.set('test-pause-123', mockUpload);
      uploadService.pauseUpload('test-pause-123');

      const upload = (uploadService as any).activeUploads.get('test-pause-123');
      expect(upload?.status).toBe('paused');
    });

    it('should not throw error if upload does not exist', () => {
      expect(() => {
        uploadService.pauseUpload('non-existent-upload');
      }).not.toThrow();
    });
  });

  describe('resumeUpload', () => {
    it('should resume paused upload', () => {
      const mockUpload = {
        uploadId: 'test-resume-123',
        filename: 'test.jpg',
        progress: 50,
        uploadedChunks: 2,
        totalChunks: 4,
        status: 'paused' as const,
        retryCount: 0,
      };

      (uploadService as any).activeUploads.set('test-resume-123', mockUpload);
      uploadService.resumeUpload('test-resume-123');

      const upload = (uploadService as any).activeUploads.get('test-resume-123');
      expect(upload?.status).toBe('pending');
    });

    it('should not resume non-paused upload', () => {
      const mockUpload = {
        uploadId: 'test-resume-123',
        filename: 'test.jpg',
        progress: 50,
        uploadedChunks: 2,
        totalChunks: 4,
        status: 'uploading' as const,
        retryCount: 0,
      };

      (uploadService as any).activeUploads.set('test-resume-123', mockUpload);
      uploadService.resumeUpload('test-resume-123');

      const upload = (uploadService as any).activeUploads.get('test-resume-123');
      expect(upload?.status).toBe('uploading'); // Should not change
    });
  });

  describe('upload history', () => {
    it('should get empty history when no history exists', async () => {
      mockedAsyncStorage.getItem.mockResolvedValue(null);
      
      const history = await uploadService.getUploadHistory();
      expect(history).toEqual([]);
    });

    it('should get upload history', async () => {
      const mockHistory = [
        {
          filename: 'test1.jpg',
          status: 'completed',
          timestamp: Date.now(),
        },
        {
          filename: 'test2.jpg',
          status: 'error',
          timestamp: Date.now(),
          error: 'Upload failed',
        },
      ];

      mockedAsyncStorage.getItem.mockResolvedValue(JSON.stringify(mockHistory));
      
      const history = await uploadService.getUploadHistory();
      expect(history).toEqual(mockHistory);
    });

    it('should save upload history', async () => {
      const mockUpload = {
        filename: 'test.jpg',
        status: 'completed',
        timestamp: Date.now(),
        filePath: '/uploads/test.jpg',
      };

      mockedAsyncStorage.getItem.mockResolvedValue(null);
      
      await uploadService.saveUploadHistory(mockUpload);

      expect(mockedAsyncStorage.setItem).toHaveBeenCalledWith(
        'uploadHistory',
        expect.stringContaining('test.jpg')
      );
    });

    it('should clear upload history', async () => {
      await uploadService.clearUploadHistory();

      expect(mockedAsyncStorage.removeItem).toHaveBeenCalledWith('uploadHistory');
    });
  });

  describe('duplicate file handling', () => {
    it('should handle duplicate files correctly', async () => {
      const mockFile: FileInfo = {
        uri: 'file://test.jpg',
        name: 'test.jpg',
        type: 'image/jpeg',
        size: 1024,
      };

      const mockOnComplete = jest.fn();
      
      mockAxiosPost.mockResolvedValue({
        data: {
          uploadId: 'test-upload-123',
          isDuplicate: true,
          existingFile: '/uploads/existing-file.jpg',
        },
      });

      await uploadService.uploadFile(mockFile, undefined, mockOnComplete);

      await new Promise(resolve => setTimeout(resolve, 100));

      expect(mockOnComplete).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          isDuplicate: true,
          filename: 'test.jpg',
          filePath: '/uploads/existing-file.jpg',
        })
      );
    });
  });
});

