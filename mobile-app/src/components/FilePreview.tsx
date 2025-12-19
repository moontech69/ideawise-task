import React from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { FileInfo } from '../types';

interface FilePreviewProps {
  file: FileInfo;
  onRemove?: () => void;
  showRemoveButton?: boolean;
}

const { width } = Dimensions.get('window');
const PREVIEW_SIZE = (width - 60) / 3; // 3 items per row with margins

const FilePreview: React.FC<FilePreviewProps> = ({
  file,
  onRemove,
  showRemoveButton = true,
}) => {
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getFileIcon = (): string => {
    if (file.type.startsWith('image/')) {
      return 'image';
    } else if (file.type.startsWith('video/')) {
      return 'movie';
    } else if (file.type.startsWith('audio/')) {
      return 'library-music';
    } else {
      return 'insert-drive-file';
    }
  };

  const isImage = file.type.startsWith('image/');
  const isVideo = file.type.startsWith('video/');

  return (
    <View style={styles.container}>
      <View style={styles.preview}>
        {isImage ? (
          <Image source={{ uri: file.uri }} style={styles.image} />
        ) : (
          <View style={styles.iconContainer}>
            <Icon name={getFileIcon()} size={48} color="#9ca3af" />
            {isVideo && (
              <View style={styles.playIcon}>
                <Icon name="play-arrow" size={28} color="#fff" />
              </View>
            )}
          </View>
        )}
        
        {showRemoveButton && onRemove && (
          <TouchableOpacity style={styles.removeButton} onPress={onRemove}>
            <Icon name="close" size={16} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
      
      <View style={styles.info}>
        <Text style={styles.filename} numberOfLines={2}>
          {file.name}
        </Text>
        <Text style={styles.filesize}>
          {formatFileSize(file.size)}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: PREVIEW_SIZE,
    marginBottom: 15,
  },
  preview: {
    width: PREVIEW_SIZE,
    height: PREVIEW_SIZE,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#f3f4f6',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  iconContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  playIcon: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 16,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeButton: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#ef4444',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  info: {
    marginTop: 8,
    paddingHorizontal: 4,
  },
  filename: {
    fontSize: 12,
    fontWeight: '500',
    color: '#111827',
    lineHeight: 16,
  },
  filesize: {
    fontSize: 10,
    color: '#6b7280',
    marginTop: 2,
  },
});

export default FilePreview;