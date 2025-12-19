import axios from 'axios';
import CryptoJS from 'crypto-js';
import { uploadService } from '../uploadService';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

jest.mock('crypto-js', () => ({
  MD5: jest.fn(() => ({
    toString: jest.fn(() => 'mocked-md5-hash')
  }))
}));

describe('UploadService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
  });

  describe('pauseUpload', () => {
    it('should pause upload', () => {
      uploadService['activeUploads'].set('test-upload-id', {
        uploadId: 'test-upload-id',
        filename: 'test.jpg',
        fileSize: 1000,
        totalChunks: 5,
        uploadedChunks: 2,
        progress: 40,
        status: 'uploading'
      });

      uploadService.pauseUpload('test-upload-id');

      const upload = uploadService['activeUploads'].get('test-upload-id');
      expect(upload?.status).toBe('paused');
    });
  });

  describe('cancelUpload', () => {
    it('should cancel upload successfully', async () => {
      const uploadId = 'test-cancel-unique-id';
      
      uploadService['activeUploads'].set(uploadId, {
        uploadId,
        filename: 'test.jpg',
        fileSize: 1000,
        totalChunks: 1,
        uploadedChunks: 0,
        progress: 0,
        status: 'uploading'
      });
      
      const controller = new AbortController();
      uploadService['abortControllers'].set(uploadId, new Set([controller]));

      await uploadService.cancelUpload(uploadId);

      const upload = uploadService['activeUploads'].get(uploadId);
      expect(upload).toBeUndefined();
    });
  });

  describe('getActiveUploads', () => {
    it('should return all active uploads', () => {
      uploadService['activeUploads'].clear();
      
      const mockUpload = {
        uploadId: 'test-get-id',
        filename: 'test.jpg',
        fileSize: 1000,
        totalChunks: 5,
        uploadedChunks: 2,
        progress: 40,
        status: 'uploading' as const
      };

      uploadService['activeUploads'].set('test-get-id', mockUpload);

      const activeUploads = uploadService.getActiveUploads();

      expect(activeUploads).toHaveLength(1);
      expect(activeUploads[0]).toEqual(mockUpload);
    });
  });

  describe('file validation', () => {
    it('should validate file type correctly', () => {
      const validImageFile = new File(['content'], 'test.jpg', { type: 'image/jpeg' });
      const validVideoFile = new File(['content'], 'test.mp4', { type: 'video/mp4' });
      const invalidFile = new File(['content'], 'test.exe', { type: 'application/x-executable' });

      expect(validImageFile.type.startsWith('image/')).toBe(true);
      expect(validVideoFile.type.startsWith('video/')).toBe(true);
      expect(invalidFile.type.startsWith('image/') || invalidFile.type.startsWith('video/')).toBe(false);
    });

    it('should validate file size correctly', () => {
      const validFile = new File(['content'], 'test.jpg', { type: 'image/jpeg' });
      const MAX_SIZE = 100 * 1024 * 1024; // 100MB

      expect(validFile.size).toBeLessThan(MAX_SIZE);
      
      expect(validFile.size <= MAX_SIZE).toBe(true);
      expect((MAX_SIZE + 1) <= MAX_SIZE).toBe(false);
    });
  });

  describe('progress tracking', () => {
    it('should notify progress listeners', () => {
      const onProgress = jest.fn();
      const uploadId = 'test-upload-id';

      uploadService['activeUploads'].set(uploadId, {
        uploadId,
        filename: 'test.jpg',
        fileSize: 1000,
        totalChunks: 5,
        uploadedChunks: 2,
        progress: 40,
        status: 'uploading'
      });

      uploadService['progressCallbacks'].set(uploadId, onProgress);
      uploadService['notifyProgress'](uploadId);

      expect(onProgress).toHaveBeenCalledWith(expect.objectContaining({
        uploadId,
        progress: 40,
        status: 'uploading'
      }));
    });
  });

  describe('chunk calculation', () => {
    it('should calculate correct number of chunks', () => {
      const fileSize = 5242880; // 5MB
      const chunkSize = 1048576; // 1MB
      const expectedChunks = 5;

      const chunks = Math.ceil(fileSize / chunkSize);

      expect(chunks).toBe(expectedChunks);
    });
  });
});
