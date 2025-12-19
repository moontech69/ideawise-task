import React, { useState, useCallback, useEffect } from 'react';
import FileDropzone from './FileDropzone';
import FilePreview from './FilePreview';
import UploadProgress from './UploadProgress';
import { uploadService, UploadProgress as UploadProgressType } from '../services/uploadService';
import './UploadManager.css';

const UploadManager: React.FC = () => {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [activeUploads, setActiveUploads] = useState<UploadProgressType[]>([]);
  const [uploadHistory, setUploadHistory] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [notifications, setNotifications] = useState<Array<{
    id: string;
    type: 'success' | 'error' | 'info';
    message: string;
  }>>([]);

  useEffect(() => {
    setUploadHistory(uploadService.getUploadHistory());
  }, []);

  const addNotification = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    const id = Date.now().toString();
    setNotifications(prev => [...prev, { id, type, message }]);
    
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 5000);
  }, []);

  const removeNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  const handleFilesSelected = useCallback((files: File[]) => {
    setSelectedFiles(prev => [...prev, ...files]);
  }, []);

  const handleFileRemove = useCallback((index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  }, []);

  const handleStartUpload = useCallback(async () => {
    if (selectedFiles.length === 0) {
      addNotification('error', 'Please select files to upload');
      return;
    }

    setIsUploading(true);
    const uploads: UploadProgressType[] = [];

    for (const file of selectedFiles) {
      try {
        await uploadService.uploadFile(
          file,
          (progress) => {
            setActiveUploads(prev => {
              const index = prev.findIndex(u => u.uploadId === progress.uploadId);
              if (index >= 0) {
                const updated = [...prev];
                updated[index] = progress;
                return updated;
              } else {
                return [...prev, progress];
              }
            });
          },
          (result) => {
            if (result.isDuplicate) {
              addNotification('info', `${result.filename} already exists and was skipped`);
            } else {
              addNotification('success', `${result.filename} uploaded successfully`);
            }
            
            const historyItem = {
              filename: result.filename,
              status: 'completed',
              timestamp: Date.now(),
              filePath: result.filePath
            };
            uploadService.saveUploadHistory(historyItem);
            setUploadHistory(uploadService.getUploadHistory());
            
            setActiveUploads(prev => prev.filter(u => u.filename !== result.filename));
          },
          (error) => {
            addNotification('error', `Failed to upload ${file.name}: ${error}`);
            
            setActiveUploads(prev => 
              prev.map(u => 
                u.filename === file.name 
                  ? { ...u, status: 'error' as const, error }
                  : u
              )
            );
          }
        );
      } catch (error: any) {
        addNotification('error', `Failed to start upload for ${file.name}: ${error.message}`);
      }
    }

    setSelectedFiles([]);
    setIsUploading(false);
  }, [selectedFiles, addNotification]);

  const handlePauseUpload = useCallback(async (uploadId: string) => {
    try {
      await uploadService.pauseUpload(uploadId);
      addNotification('info', 'Upload paused');
    } catch (error: any) {
      addNotification('error', `Failed to pause upload: ${error.message}`);
    }
  }, [addNotification]);

  const handleResumeUpload = useCallback(async (uploadId: string) => {
    try {
      await uploadService.resumeUpload(uploadId);
      addNotification('info', 'Upload resumed');
    } catch (error: any) {
      addNotification('error', `Failed to resume upload: ${error.message}`);
    }
  }, [addNotification]);

  const handleCancelUpload = useCallback(async (uploadId: string) => {
    try {
      await uploadService.cancelUpload(uploadId);
      setActiveUploads(prev => prev.filter(u => u.uploadId !== uploadId));
      addNotification('info', 'Upload cancelled');
    } catch (error: any) {
      addNotification('error', `Failed to cancel upload: ${error.message}`);
    }
  }, [addNotification]);

  const handleClearHistory = useCallback(() => {
    uploadService.clearUploadHistory();
    setUploadHistory([]);
    addNotification('info', 'Upload history cleared');
  }, [addNotification]);

  const formatTimestamp = (timestamp: number): string => {
    return new Date(timestamp).toLocaleString();
  };

  return (
    <div className="upload-manager">
      {notifications.length > 0 && (
        <div className="notifications">
          {notifications.map(notification => (
            <div
              key={notification.id}
              className={`notification notification-${notification.type}`}
            >
              <span>{notification.message}</span>
              <button
                className="notification-close"
                onClick={() => removeNotification(notification.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="upload-section">
        <h2>Upload Media Files</h2>
        
        <FileDropzone
          onFilesSelected={handleFilesSelected}
          disabled={isUploading}
        />

        {selectedFiles.length > 0 && (
          <div className="selected-files">
            <div className="section-header">
              <h3>Selected Files ({selectedFiles.length})</h3>
              <button
                className="btn btn-primary"
                onClick={handleStartUpload}
                disabled={isUploading}
              >
                {isUploading ? 'Starting Upload...' : 'Start Upload'}
              </button>
            </div>
            
            <div className="file-list">
              {selectedFiles.map((file, index) => (
                <FilePreview
                  key={`${file.name}-${index}`}
                  file={file}
                  onRemove={() => handleFileRemove(index)}
                />
              ))}
            </div>
          </div>
        )}

        {activeUploads.length > 0 && (
          <div className="active-uploads">
            <h3>Active Uploads ({activeUploads.length})</h3>
            <div className="upload-list">
              {activeUploads.map(upload => (
                <UploadProgress
                  key={upload.uploadId}
                  upload={upload}
                  onPause={handlePauseUpload}
                  onResume={handleResumeUpload}
                  onCancel={handleCancelUpload}
                />
              ))}
            </div>
          </div>
        )}

        {uploadHistory.length > 0 && (
          <div className="upload-history">
            <div className="section-header">
              <h3>Upload History ({uploadHistory.length})</h3>
              <button
                className="btn btn-secondary"
                onClick={handleClearHistory}
              >
                Clear History
              </button>
            </div>
            
            <div className="history-list">
              {uploadHistory.slice(0, 10).map((item, index) => (
                <div key={index} className="history-item">
                  <div className="history-info">
                    <div className="history-filename">{item.filename}</div>
                    <div className="history-timestamp">
                      {formatTimestamp(item.timestamp)}
                    </div>
                  </div>
                  <div className={`history-status status-${item.status}`}>
                    {item.status}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UploadManager;