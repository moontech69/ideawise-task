import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import DocumentPicker, {
  DocumentPickerResponse,
  types,
} from 'react-native-document-picker';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { FileInfo, DocumentPickerOptions } from '../types';
import permissionService from '../services/permissionService';

interface FilePickerProps {
  onFilesSelected: (files: FileInfo[]) => void;
  allowMultiple?: boolean;
  maxFiles?: number;
  disabled?: boolean;
  acceptedTypes?: string[];
}

const FilePicker: React.FC<FilePickerProps> = ({
  onFilesSelected,
  allowMultiple = true,
  maxFiles = 10,
  disabled = false,
  acceptedTypes = ['image/*', 'video/*'],
}) => {
  const [isLoading, setIsLoading] = useState(false);

  const getDocumentPickerTypes = (): string[] => {
    const typeMap: { [key: string]: string } = {
      'image/*': types.images,
      'video/*': types.video,
      'audio/*': types.audio,
      'application/pdf': types.pdf,
      'text/*': types.plainText,
    };

    const pickerTypes: string[] = [];
    
    acceptedTypes.forEach(type => {
      if (typeMap[type]) {
        pickerTypes.push(typeMap[type]);
      }
    });

    if (pickerTypes.length === 0) {
      pickerTypes.push(types.images, types.video);
    }

    return pickerTypes;
  };

  const validateFile = (file: DocumentPickerResponse): boolean => {
    const maxSize = 100 * 1024 * 1024; // 100MB
    if (file.size && file.size > maxSize) {
      Alert.alert(
        'File Too Large',
        `${file.name} is larger than 100MB. Please select a smaller file.`
      );
      return false;
    }

    if (file.type) {
      const isValidType = acceptedTypes.some(acceptedType => {
        if (acceptedType.endsWith('/*')) {
          const baseType = acceptedType.split('/')[0];
          return file.type!.startsWith(baseType);
        }
        return file.type === acceptedType;
      });

      if (!isValidType) {
        Alert.alert(
          'Invalid File Type',
          `${file.name} is not a supported file type.`
        );
        return false;
      }
    }

    return true;
  };

  const handleFilePicker = async () => {
    setIsLoading(true);

    try {
      const pickerOptions: DocumentPickerOptions = {
        type: getDocumentPickerTypes(),
        allowMultiSelection: allowMultiple,
        copyTo: 'cachesDirectory',
      };

      const results = await DocumentPicker.pick(pickerOptions);
      
      const validFiles: FileInfo[] = [];
      
      for (const file of results) {
        if (validFiles.length >= maxFiles) {
          Alert.alert(
            'Too Many Files',
            `You can only select up to ${maxFiles} files at once.`
          );
          break;
        }

        if (validateFile(file)) {
          validFiles.push({
            uri: file.uri,
            name: file.name || "",
            type: file.type || 'application/octet-stream',
            size: file.size || 0,
          });
        }
      }

      if (validFiles.length > 0) {
        onFilesSelected(validFiles);
      }

    } catch (error: any) {
      if (DocumentPicker.isCancel(error)) {
        console.log('User cancelled file picker');
      } else {
        console.error('Error picking files:', error);
        Alert.alert(
          'Error',
          'Failed to select files. Please try again.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const getAcceptedTypesText = (): string => {
    const typeNames = acceptedTypes.map(type => {
      switch (type) {
        case 'image/*':
          return 'Images';
        case 'video/*':
          return 'Videos';
        case 'audio/*':
          return 'Audio';
        case 'application/pdf':
          return 'PDF';
        default:
          return type;
      }
    });

    return typeNames.join(', ');
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.pickerButton, disabled && styles.disabled]}
        onPress={handleFilePicker}
        disabled={disabled || isLoading}
      >
        <Icon 
          name={isLoading ? "hourglass-empty" : "insert-drive-file"} 
          size={24} 
          color="#fff" 
        />
        <Text style={styles.pickerButtonText}>
          {isLoading ? 'Loading...' : 'Select Files'}
        </Text>
      </TouchableOpacity>

      <Text style={styles.supportText}>
        Supported: {getAcceptedTypesText()} (up to 100MB each)
      </Text>
      
      {allowMultiple && (
        <Text style={styles.supportText}>
          Maximum {maxFiles} files at once
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
  },
  pickerButton: {
    backgroundColor: '#10b981',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    elevation: 3,
    shadowColor: '#10b981',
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
  pickerButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  supportText: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 5,
  },
});

export default FilePicker;