import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Alert,
  RefreshControl,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import CameraCapture from '../components/CameraCapture';
import FilePicker from '../components/FilePicker';
import FilePreview from '../components/FilePreview';
import UploadProgress from '../components/UploadProgress';
import { FileInfo, UploadProgress as UploadProgressType } from '../types';
import uploadService from '../services/uploadService';
import permissionService from '../services/permissionService';

const UploadScreen: React.FC = () => {
  const [selectedFiles, setSelectedFiles] = useState<FileInfo[]>([]);
  const [activeUploads, setActiveUploads] = useState<UploadProgressType[]>([]);
  const [uploadHistory, setUploadHistory] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    initializeScreen();
  }, []);

  const initializeScreen = async () => {
    try {
      const permissions = await permissionService.checkPermissions();
      if (!permissions.camera || !permissions.storage) {
        await permissionService.requestPermissions();
      }

      try {
        loadUploadHistory();
      } catch (historyError) {
        console.error('Error loading upload history:', historyError);
      }

      if (uploadService && typeof uploadService.resumeIncompleteUploads === 'function') {
        try {
          await uploadService.resumeIncompleteUploads();
        } catch (resumeError) {
          console.error('Error resuming uploads:', resumeError);
        }
      } else {
        console.warn('uploadService not available');
      }

      if (uploadService && typeof uploadService.startBackgroundUpload === 'function') {
        uploadService.startBackgroundUpload();
      }
    } catch (error) {
      console.error('Error initializing screen:', error);
    }
  };

  const loadUploadHistory = async () => {
    try {
      if (uploadService && typeof uploadService.getUploadHistory === 'function') {
        const history = await uploadService.getUploadHistory();
        setUploadHistory(history);
      } else {
        console.warn('uploadService.getUploadHistory not available');
        setUploadHistory([]);
      }
    } catch (error) {
      console.error('Error loading upload history:', error);
      setUploadHistory([]);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadUploadHistory();
    setActiveUploads(uploadService.getActiveUploads());
    setRefreshing(false);
  }, []);

  const handleFilesSelected = useCallback((files: FileInfo[]) => {
    const totalFiles = selectedFiles.length + files.length;
    if (totalFiles > 10) {
      Alert.alert(
        'Too Many Files',
        `You can only select up to 10 files at once. Currently selected: ${selectedFiles.length}`
      );
      return;
    }

    const validFiles: FileInfo[] = [];
    const maxSize = 100 * 1024 * 1024; // 100MB

    for (const file of files) {
      if (file.size > maxSize) {
        Alert.alert(
          'File Too Large',
          `${file.name} is larger than 100MB and will be skipped.`
        );
        continue;
      }

      if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
        Alert.alert(
          'Invalid File Type',
          `${file.name} is not a supported media file and will be skipped.`
        );
        continue;
      }

      validFiles.push(file);
    }

    if (validFiles.length > 0) {
      setSelectedFiles(prev => [...prev, ...validFiles]);
    }
  }, [selectedFiles]);

  const handleFileRemove = useCallback((index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  }, []);

  const handleStartUpload = useCallback(async () => {
    if (selectedFiles.length === 0) {
      Alert.alert('No Files', 'Please select files to upload');
      return;
    }

    console.log('[UploadScreen] Starting upload for', selectedFiles.length, 'files');
    setIsUploading(true);

    try {
      const uploadPromises: Promise<void>[] = [];

      for (const file of selectedFiles) {
        console.log('[UploadScreen] Starting upload for file:', file.name, 'URI:', file.uri);
        
        const uploadPromise = uploadService.uploadFile(
          file,
          (progress) => {
            console.log('[UploadScreen] Progress update:', {
              uploadId: progress.uploadId,
              filename: progress.filename,
              progress: progress.progress,
              status: progress.status,
              uploadedChunks: progress.uploadedChunks,
              totalChunks: progress.totalChunks
            });
            
            const sanitizedProgress: UploadProgressType = {
              uploadId: String(progress.uploadId || ''),
              filename: String(progress.filename || ''),
              progress: typeof progress.progress === 'number' ? progress.progress : 0,
              uploadedChunks: typeof progress.uploadedChunks === 'number' ? progress.uploadedChunks : 0,
              totalChunks: typeof progress.totalChunks === 'number' ? progress.totalChunks : 0,
              status: progress.status || 'pending',
              retryCount: typeof progress.retryCount === 'number' ? progress.retryCount : 0,
              error: progress.error ? String(progress.error) : undefined,
            };
            
            setActiveUploads(prev => {
              const index = prev.findIndex(u => u.uploadId === sanitizedProgress.uploadId);
              if (index >= 0) {
                const updated = [...prev];
                updated[index] = sanitizedProgress;
                return updated;
              } else {
                return [...prev, sanitizedProgress];
              }
            });
          },
          (result) => {
            console.log('[UploadScreen] Upload complete:', {
              filename: result.filename,
              filePath: result.filePath,
              isDuplicate: result.isDuplicate,
              success: result.success
            });
            
            if (result.isDuplicate) {
              Alert.alert('Duplicate File', `${result.filename} already exists and was skipped`);
            } else {
              Alert.alert('Upload Complete', `${result.filename} uploaded successfully`);
            }
            
            loadUploadHistory();
            
            setActiveUploads(prev => prev.filter(u => u.filename !== result.filename));
          },
          (error) => {
            console.error('[UploadScreen] Upload error callback:', {
              filename: file.name,
              error: error,
              errorType: typeof error,
              errorString: String(error)
            });
            
            Alert.alert('Upload Failed', `Failed to upload ${file.name}: ${error}`);
            
            setActiveUploads(prev => 
              prev.map(u => 
                u.filename === file.name 
                  ? { ...u, status: 'error' as const, error: String(error) }
                  : u
              )
            );
          }
        ).catch((error: any) => {
          console.error('[UploadScreen] Upload promise rejected:', {
            filename: file.name,
            error: error,
            errorMessage: error?.message,
            errorStack: error?.stack,
            errorString: String(error)
          });
          
          Alert.alert('Upload Error', `Failed to start upload for ${file.name}: ${error?.message || String(error)}`);
          
          setActiveUploads(prev => 
            prev.map(u => 
              u.filename === file.name 
                ? { ...u, status: 'error' as const, error: error?.message || String(error) }
                : u
            )
          );
        });

        uploadPromises.push(uploadPromise);
      }

      await Promise.allSettled(uploadPromises);
      console.log('[UploadScreen] All uploads initiated');

      setSelectedFiles([]);
    } catch (error: any) {
      console.error('[UploadScreen] Fatal error in handleStartUpload:', {
        error: error,
        errorMessage: error?.message,
        errorStack: error?.stack,
        errorString: String(error)
      });
      Alert.alert('Upload Error', `Failed to start uploads: ${error?.message || String(error)}`);
    } finally {
      console.log('[UploadScreen] Resetting isUploading state');
      setIsUploading(false);
    }
  }, [selectedFiles, loadUploadHistory]);

  const handlePauseUpload = useCallback(async (uploadId: string) => {
    try {
      await uploadService.pauseUpload(uploadId);
    } catch (error: any) {
      Alert.alert('Error', `Failed to pause upload: ${error.message}`);
    }
  }, []);

  const handleResumeUpload = useCallback(async (uploadId: string) => {
    try {
      await uploadService.resumeUpload(uploadId);
    } catch (error: any) {
      Alert.alert('Error', `Failed to resume upload: ${error.message}`);
    }
  }, []);

  const handleCancelUpload = useCallback(async (uploadId: string) => {
    try {
      await uploadService.cancelUpload(uploadId);
      setActiveUploads(prev => prev.filter(u => u.uploadId !== uploadId));
    } catch (error: any) {
      Alert.alert('Error', `Failed to cancel upload: ${error.message}`);
    }
  }, []);

  const handleClearHistory = useCallback(async () => {
    Alert.alert(
      'Clear History',
      'Are you sure you want to clear the upload history?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            await uploadService.clearUploadHistory();
            setUploadHistory([]);
          },
        },
      ]
    );
  }, []);

  const formatTimestamp = (timestamp: number): string => {
    return new Date(timestamp).toLocaleString();
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#667eea" />
      
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Media Upload</Text>
        <Text style={styles.headerSubtitle}>Upload images and videos</Text>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* File Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Files</Text>
          
          <CameraCapture
            onFilesSelected={handleFilesSelected}
            disabled={isUploading}
          />
          
          <FilePicker
            onFilesSelected={handleFilesSelected}
            disabled={isUploading}
          />
        </View>

        {/* Selected Files */}
        {selectedFiles.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                Selected Files ({selectedFiles.length})
              </Text>
              <TouchableOpacity
                style={[styles.uploadButtonTouchable, isUploading && styles.uploadButtonDisabled]}
                onPress={handleStartUpload}
                disabled={isUploading}
              >
                <Icon 
                  name={isUploading ? "hourglass-empty" : "cloud-upload"} 
                  size={20} 
                  color="#fff" 
                  style={{ marginRight: 8 }}
                />
                <Text style={styles.uploadButtonText}>
                  {isUploading ? 'Uploading...' : 'Upload All'}
                </Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.fileGrid}>
              {selectedFiles.map((file, index) => (
                <FilePreview
                  key={`${file.name}-${index}`}
                  file={file}
                  onRemove={() => handleFileRemove(index)}
                />
              ))}
            </View>
          </View>
        )}

        {/* Active Uploads */}
        {activeUploads.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Active Uploads ({activeUploads.length})
            </Text>
            
            {activeUploads.map(upload => (
              <UploadProgress
                key={upload.uploadId}
                upload={upload}
                onPause={handlePauseUpload}
                onResume={handleResumeUpload}
                onCancel={handleCancelUpload}
              />
            ))}
          </View>
        )}

        {/* Upload History */}
        {uploadHistory.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                Upload History ({uploadHistory.length})
              </Text>
              <TouchableOpacity 
                style={styles.clearButtonTouchable}
                onPress={handleClearHistory}
              >
                <Icon name="delete" size={18} color="#ef4444" />
                <Text style={styles.clearButtonText}>Clear</Text>
              </TouchableOpacity>
            </View>
            
            {uploadHistory.slice(0, 10).map((item, index) => (
              <View key={index} style={styles.historyItem}>
                <View style={styles.historyInfo}>
                  <View style={styles.historyFilenameRow}>
                    <Icon 
                      name={item.status === 'completed' ? 'check-circle' : 'error-outline'} 
                      size={18} 
                      color={item.status === 'completed' ? '#10b981' : '#ef4444'}
                      style={{ marginRight: 8 }}
                    />
                    <Text style={styles.historyFilename}>{item.filename}</Text>
                  </View>
                  <Text style={styles.historyTimestamp}>
                    {formatTimestamp(item.timestamp)}
                  </Text>
                </View>
                <View style={[
                  styles.historyStatus,
                  { backgroundColor: item.status === 'completed' ? '#ecfdf5' : '#fef2f2' }
                ]}>
                  <Text style={[
                    styles.historyStatusText,
                    { color: item.status === 'completed' ? '#065f46' : '#991b1b' }
                  ]}>
                    {item.status === 'completed' ? 'Success' : 'Failed'}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    backgroundColor: '#667eea',
    paddingHorizontal: 20,
    paddingVertical: 20,
    paddingTop: 40,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginVertical: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  uploadButtonTouchable: {
    backgroundColor: '#667eea',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#667eea',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  uploadButtonDisabled: {
    backgroundColor: '#9ca3af',
    elevation: 0,
    shadowOpacity: 0,
  },
  uploadButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  clearButtonTouchable: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  clearButtonText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  fileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  historyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  historyInfo: {
    flex: 1,
    marginRight: 12,
  },
  historyFilenameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  historyFilename: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    flex: 1,
  },
  historyTimestamp: {
    fontSize: 12,
    color: '#6b7280',
  },
  historyStatus: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  historyStatusText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
});

export default UploadScreen;