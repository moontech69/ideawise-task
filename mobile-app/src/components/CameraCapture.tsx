import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
  Dimensions,
} from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  ImagePickerResponse,
  MediaType,
  CameraOptions
} from 'react-native-image-picker';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { FileInfo } from '../types';
import permissionService from '../services/permissionService';

interface CameraCaptureProps {
  onFilesSelected: (files: FileInfo[]) => void;
  mediaType?: MediaType;
  maxFiles?: number;
  disabled?: boolean;
}

const CameraCapture: React.FC<CameraCaptureProps> = ({
  onFilesSelected,
  mediaType = 'mixed',
  maxFiles = 10,
  disabled = false,
}) => {
  const [modalVisible, setModalVisible] = useState(false);

  const cameraOptions: CameraOptions = {
    mediaType,
    quality: 0.5,
    maxWidth: 1920,
    maxHeight: 1080,
    includeBase64: false,
  };

  const handleCameraLaunch = async () => {
    setModalVisible(false);

    const hasPermission = await permissionService.requestCameraPermission();
    if (!hasPermission) {
      permissionService.showPermissionDeniedAlert('Camera');
      return;
    }

    launchCamera(cameraOptions, handleImagePickerResponse);
  };

  const handleGalleryLaunch = async () => {
    setModalVisible(false);

    try {
      const hasPermission = await permissionService.requestStoragePermission();
      if (!hasPermission) {
        permissionService.showPermissionDeniedAlert('Photo Library');
        return;
      }

      launchImageLibrary(
        {
          ...cameraOptions,
          selectionLimit: maxFiles,
        },
        handleImagePickerResponse
      );
    } catch (error: any) {
      console.error('Error launching gallery:', error);
      Alert.alert(
        'Error',
        `Failed to open gallery: ${error.message || 'Unknown error'}`
      );
    }
  };

  const handleImagePickerResponse = (response: ImagePickerResponse) => {
    if (response.didCancel || response.errorMessage) {
      if (response.errorMessage) {
        Alert.alert('Error', response.errorMessage);
      }
      return;
    }

    if (response.assets && response.assets.length > 0) {
      const files: FileInfo[] = response.assets
        .filter(asset => asset.uri && asset.fileName && asset.type && asset.fileSize)
        .map(asset => ({
          uri: asset.uri!,
          name: asset.fileName!,
          type: asset.type!,
          size: asset.fileSize!,
        }));

      if (files.length > 0) {
        onFilesSelected(files);
      }
    }
  };

  const getMediaTypeIcon = () => {
    switch (mediaType) {
      case 'photo':
        return 'add-a-photo';
      case 'video':
        return 'videocam';
      default:
        return 'add-photo-alternate';
    }
  };

  const getMediaTypeText = () => {
    switch (mediaType) {
      case 'photo':
        return 'Take Photo';
      case 'video':
        return 'Record Video';
      default:
        return 'Select Media';
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.captureButton, disabled && styles.disabled]}
        onPress={() => setModalVisible(true)}
        disabled={disabled}
      >
        <Icon name={getMediaTypeIcon()} size={24} color="#fff" />
        <Text style={styles.captureButtonText}>{getMediaTypeText()}</Text>
      </TouchableOpacity>

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Source</Text>
            
            <TouchableOpacity
              style={styles.modalOption}
              onPress={handleCameraLaunch}
            >
              <View style={styles.modalIconContainer}>
                <Icon name="camera-alt" size={28} color="#3b82f6" />
              </View>
              <View style={styles.modalTextContainer}>
                <Text style={styles.modalOptionText}>Take Photo/Video</Text>
                <Text style={styles.modalOptionSubtext}>Use camera to capture new media</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalOption}
              onPress={handleGalleryLaunch}
            >
              <View style={styles.modalIconContainer}>
                <Icon name="collections" size={28} color="#10b981" />
              </View>
              <View style={styles.modalTextContainer}>
                <Text style={styles.modalOptionText}>Choose from Gallery</Text>
                <Text style={styles.modalOptionSubtext}>Select existing photos or videos</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
  },
  captureButton: {
    backgroundColor: '#667eea',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    elevation: 3,
    shadowColor: '#667eea',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  disabled: {
    backgroundColor: '#9ca3af',
    elevation: 0,
    shadowOpacity: 0,
  },
  captureButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
    minHeight: 200,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 20,
    color: '#111827',
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  modalIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  modalTextContainer: {
    flex: 1,
  },
  modalOptionText: {
    fontSize: 16,
    color: '#111827',
    fontWeight: '600',
    marginBottom: 2,
  },
  modalOptionSubtext: {
    fontSize: 13,
    color: '#6b7280',
    fontWeight: '400',
  },
  modalCancel: {
    alignItems: 'center',
    paddingVertical: 15,
    marginTop: 10,
  },
  modalCancelText: {
    fontSize: 16,
    color: '#6b7280',
    fontWeight: '500',
  },
});

export default CameraCapture;