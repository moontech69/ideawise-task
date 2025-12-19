import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import * as Progress from 'react-native-progress';
import { UploadProgress as UploadProgressType } from '../types';

interface UploadProgressProps {
  upload: UploadProgressType;
  onPause?: (uploadId: string) => void;
  onResume?: (uploadId: string) => void;
  onCancel?: (uploadId: string) => void;
}

const UploadProgressComponent: React.FC<UploadProgressProps> = ({
  upload,
  onPause,
  onResume,
  onCancel,
}) => {
  if (!upload || !upload.uploadId) {
    return null;
  }

  const getStatusColor = (): string => {
    switch (upload.status) {
      case 'completed':
        return '#10b981';
      case 'error':
        return '#ef4444';
      case 'paused':
        return '#f59e0b';
      case 'cancelled':
        return '#6b7280';
      default:
        return '#3b82f6';
    }
  };

  const getStatusIcon = (): string => {
    switch (upload.status) {
      case 'completed':
        return 'check-circle';
      case 'error':
        return 'error-outline';
      case 'paused':
        return 'pause-circle-outline';
      case 'cancelled':
        return 'cancel';
      case 'uploading':
        return 'cloud-upload';
      default:
        return 'pending';
    }
  };

  const getStatusText = (): string => {
    if (!upload || !upload.status) {
      return 'Unknown';
    }
    
    switch (upload.status) {
      case 'pending':
        return 'Pending...';
      case 'uploading':
        const uploaded = typeof upload.uploadedChunks === 'number' ? upload.uploadedChunks : 0;
        const total = typeof upload.totalChunks === 'number' ? upload.totalChunks : 0;
        return `Uploading... ${uploaded}/${total} chunks`;
      case 'paused':
        return 'Paused';
      case 'completed':
        return 'Completed';
      case 'error':
        const errorMessage = upload.error ? String(upload.error) : 'Unknown error';
        return `Error: ${errorMessage}`;
      case 'cancelled':
        return 'Cancelled';
      default:
        return 'Unknown';
    }
  };

  const canPause = upload.status === 'uploading' || upload.status === 'pending';
  const canResume = upload.status === 'paused';
  const canCancel = upload.status !== 'completed' && upload.status !== 'cancelled';

  const safeFilename = upload.filename ? String(upload.filename) : 'Unknown file';
  const safeProgress = typeof upload.progress === 'number' ? upload.progress : 0;
  const progressValue = safeProgress / 100;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.fileInfo}>
          <Icon 
            name={getStatusIcon()} 
            size={20} 
            color={getStatusColor()} 
          />
          <Text style={styles.filename} numberOfLines={1}>
            {safeFilename}
          </Text>
        </View>
        
        <View style={styles.actions}>
          {canPause && onPause && (
            <TouchableOpacity
              style={[styles.actionButton, styles.pauseButton]}
              onPress={() => onPause(upload.uploadId)}
            >
              <Icon name="pause" size={18} color="#f59e0b" />
            </TouchableOpacity>
          )}
          
          {canResume && onResume && (
            <TouchableOpacity
              style={[styles.actionButton, styles.resumeButton]}
              onPress={() => onResume(upload.uploadId)}
            >
              <Icon name="play-arrow" size={18} color="#10b981" />
            </TouchableOpacity>
          )}
          
          {canCancel && onCancel && (
            <TouchableOpacity
              style={[styles.actionButton, styles.cancelButton]}
              onPress={() => onCancel(upload.uploadId)}
            >
              <Icon name="close" size={18} color="#ef4444" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.progressContainer}>
        <Progress.Bar
          progress={progressValue}
          width={null}
          height={6}
          color={getStatusColor()}
          unfilledColor="#e5e7eb"
          borderWidth={0}
          borderRadius={3}
        />
        
        <View style={styles.progressInfo}>
          <Text style={styles.statusText}>
            {getStatusText()}
          </Text>
          <Text style={styles.progressText}>
            {Math.round(safeProgress)}%
          </Text>
        </View>
      </View>

      {upload.retryCount !== undefined && 
       upload.retryCount !== null && 
       typeof upload.retryCount === 'number' && 
       upload.retryCount > 0 && (
        <Text style={styles.retryText}>
          Retry attempt: {upload.retryCount}/3
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  fileInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  filename: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111827',
    marginLeft: 8,
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    padding: 8,
    marginLeft: 8,
    borderRadius: 6,
    backgroundColor: '#f9fafb',
    borderWidth: 1,
  },
  pauseButton: {
    borderColor: '#fde68a',
    backgroundColor: '#fffbeb',
  },
  resumeButton: {
    borderColor: '#d1fae5',
    backgroundColor: '#ecfdf5',
  },
  cancelButton: {
    borderColor: '#fecaca',
    backgroundColor: '#fef2f2',
  },
  progressContainer: {
    marginBottom: 8,
  },
  progressInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  statusText: {
    fontSize: 12,
    color: '#6b7280',
    flex: 1,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  retryText: {
    fontSize: 11,
    color: '#f59e0b',
    fontStyle: 'italic',
    marginTop: 4,
  },
});

export default UploadProgressComponent;