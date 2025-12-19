import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import './FileDropzone.css';

interface FileDropzoneProps {
  onFilesSelected: (files: File[]) => void;
  maxFiles?: number;
  disabled?: boolean;
}

const FileDropzone: React.FC<FileDropzoneProps> = ({
  onFilesSelected,
  maxFiles = 10,
  disabled = false
}) => {
  const [dragActive, setDragActive] = useState(false);

  const validateFile = useCallback((file: File): string | null => {
    const allowedTypes = ['image/', 'video/'];
    const isValidType = allowedTypes.some(type => file.type.startsWith(type));
    
    if (!isValidType) {
      return `${file.name}: Only images and videos are allowed`;
    }

    const maxSize = 100 * 1024 * 1024;
    if (file.size > maxSize) {
      return `${file.name}: File size exceeds 100MB limit`;
    }

    return null;
  }, []);

  const onDrop = useCallback((acceptedFiles: File[], rejectedFiles: any[]) => {
    setDragActive(false);

    const validFiles: File[] = [];
    const errors: string[] = [];

    acceptedFiles.forEach(file => {
      const error = validateFile(file);
      if (error) {
        errors.push(error);
      } else {
        validFiles.push(file);
      }
    });

    rejectedFiles.forEach(({ file, errors: fileErrors }) => {
      const errorMessages = fileErrors.map((error: any) => {
        switch (error.code) {
          case 'file-too-large':
            return `${file.name}: File is too large`;
          case 'file-invalid-type':
            return `${file.name}: Invalid file type`;
          case 'too-many-files':
            return `Too many files selected. Maximum ${maxFiles} files allowed`;
          default:
            return `${file.name}: ${error.message}`;
        }
      });
      errors.push(...errorMessages);
    });

    if (errors.length > 0) {
      alert('Upload errors:\n' + errors.join('\n'));
    }

    if (validFiles.length > 0) {
      onFilesSelected(validFiles);
    }
  }, [onFilesSelected, maxFiles, validateFile]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.gif', '.webp', '.bmp', '.tiff'],
      'video/*': ['.mp4', '.mpeg', '.mov', '.avi', '.wmv', '.webm', '.3gp', '.flv']
    },
    maxFiles,
    maxSize: 100 * 1024 * 1024, // 100MB
    disabled,
    onDragEnter: () => setDragActive(true),
    onDragLeave: () => setDragActive(false)
  });

  return (
    <div
      {...getRootProps()}
      className={`file-dropzone ${isDragActive || dragActive ? 'drag-active' : ''} ${disabled ? 'disabled' : ''}`}
    >
      <input {...getInputProps()} />
      
      <div className="dropzone-content">
        <div className="dropzone-icon">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7,10 12,15 17,10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        </div>
        
        <div className="dropzone-text">
          {isDragActive || dragActive ? (
            <p>Drop files here...</p>
          ) : (
            <>
              <p>Drag & drop files here, or <span className="browse-link">browse</span></p>
              <p className="dropzone-hint">
                Support for images and videos up to 100MB each
                <br />
                Maximum {maxFiles} files at once
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default FileDropzone;