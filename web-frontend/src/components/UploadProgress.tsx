import React from 'react';
import { UploadProgress as UploadProgressType } from '../services/uploadService';
import './UploadProgress.css';

interface UploadProgressProps {
  upload: UploadProgressType;
  onPause?: (uploadId: string) => void;
  onResume?: (uploadId: string) => void;
  onCancel?: (uploadId: string) => void;
}

const UploadProgress: React.FC<UploadProgressProps> = ({
  upload,
  onPause,
  onResume,
  onCancel
}) => {
  const getStatusIcon = () => {
    switch (upload.status) {
      case 'pending':
        return (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12,6 12,12 16,14"/>
          </svg>
        );
      case 'uploading':
        return (
          <div className="upload-spinner">
            <div className="spinner"></div>
          </div>
        );
      case 'paused':
        return (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="6" y="4" width="4" height="16"/>
            <rect x="14" y="4" width="4" height="16"/>
          </svg>
        );
      case 'completed':
        return (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="20,6 9,17 4,12"/>
          </svg>
        );
      case 'error':
        return (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="15" y1="9" x2="9" y2="15"/>
            <line x1="9" y1="9" x2="15" y2="15"/>
          </svg>
        );
      case 'cancelled':
        return (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="15" y1="9" x2="9" y2="15"/>
            <line x1="9" y1="9" x2="15" y2="15"/>
          </svg>
        );
      default:
        return null;
    }
  };

  const getStatusColor = () => {
    switch (upload.status) {
      case 'pending':
        return '#6b7280';
      case 'uploading':
        return '#3b82f6';
      case 'paused':
        return '#f59e0b';
      case 'completed':
        return '#10b981';
      case 'error':
        return '#ef4444';
      case 'cancelled':
        return '#6b7280';
      default:
        return '#6b7280';
    }
  };

  const formatSpeed = (bytesPerSecond?: number): string => {
    if (!bytesPerSecond) return '';
    
    const units = ['B/s', 'KB/s', 'MB/s', 'GB/s'];
    let speed = bytesPerSecond;
    let unitIndex = 0;
    
    while (speed >= 1024 && unitIndex < units.length - 1) {
      speed /= 1024;
      unitIndex++;
    }
    
    return `${speed.toFixed(1)} ${units[unitIndex]}`;
  };

  const formatTimeRemaining = (seconds?: number): string => {
    if (!seconds || seconds === Infinity) return '';
    
    if (seconds < 60) {
      return `${Math.round(seconds)}s`;
    } else if (seconds < 3600) {
      return `${Math.round(seconds / 60)}m`;
    } else {
      return `${Math.round(seconds / 3600)}h`;
    }
  };

  return (
    <div className={`upload-progress upload-${upload.status}`}>
      <div className="upload-header">
        <div className="upload-info">
          <div className="upload-status-icon" style={{ color: getStatusColor() }}>
            {getStatusIcon()}
          </div>
          <div className="upload-details">
            <div className="upload-filename" title={upload.filename}>
              {upload.filename}
            </div>
            <div className="upload-meta">
              <span className="upload-chunks">
                {upload.uploadedChunks}/{upload.totalChunks} chunks
              </span>
              {upload.speed && (
                <span className="upload-speed">
                  {formatSpeed(upload.speed)}
                </span>
              )}
              {upload.timeRemaining && (
                <span className="upload-time-remaining">
                  {formatTimeRemaining(upload.timeRemaining)} remaining
                </span>
              )}
            </div>
          </div>
        </div>
        
        <div className="upload-actions">
          {upload.status === 'uploading' && onPause && (
            <button
              className="upload-action-btn pause-btn"
              onClick={() => onPause(upload.uploadId)}
              title="Pause upload"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="6" y="4" width="4" height="16"/>
                <rect x="14" y="4" width="4" height="16"/>
              </svg>
            </button>
          )}
          
          {upload.status === 'paused' && onResume && (
            <button
              className="upload-action-btn resume-btn"
              onClick={() => onResume(upload.uploadId)}
              title="Resume upload"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="5,3 19,12 5,21"/>
              </svg>
            </button>
          )}
          
          {(upload.status === 'uploading' || upload.status === 'paused' || upload.status === 'error') && onCancel && (
            <button
              className="upload-action-btn cancel-btn"
              onClick={() => onCancel(upload.uploadId)}
              title="Cancel upload"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          )}
        </div>
      </div>
      
      <div className="upload-progress-bar">
        <div className="progress-track">
          <div
            className="progress-fill"
            style={{
              width: `${upload.progress}%`,
              backgroundColor: getStatusColor()
            }}
          />
        </div>
        <div className="progress-text">
          {upload.status === 'error' && upload.error ? (
            <span className="error-message">{upload.error}</span>
          ) : (
            <span>{Math.round(upload.progress)}%</span>
          )}
        </div>
      </div>
    </div>
  );
};

export default UploadProgress;