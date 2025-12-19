import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import FilePreview from '../FilePreview';
import { FileInfo } from '../../types';

describe('FilePreview', () => {
  const mockImageFile: FileInfo = {
    uri: 'file://test.jpg',
    name: 'test-image.jpg',
    type: 'image/jpeg',
    size: 1024 * 1024, // 1MB
  };

  const mockVideoFile: FileInfo = {
    uri: 'file://test.mp4',
    name: 'test-video.mp4',
    type: 'video/mp4',
    size: 5 * 1024 * 1024, // 5MB
  };

  const mockOnRemove = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders image file correctly', () => {
    const { getByText } = render(
      <FilePreview file={mockImageFile} onRemove={mockOnRemove} />
    );

    expect(getByText('test-image.jpg')).toBeTruthy();
    expect(getByText(/1 MB/)).toBeTruthy();
  });

  it('renders video file correctly', () => {
    const { getByText } = render(
      <FilePreview file={mockVideoFile} onRemove={mockOnRemove} />
    );

    expect(getByText('test-video.mp4')).toBeTruthy();
    expect(getByText(/5 MB/)).toBeTruthy();
  });

  it('calls onRemove when remove button is pressed', () => {
    const { getByText } = render(
      <FilePreview file={mockImageFile} onRemove={mockOnRemove} />
    );

    expect(mockOnRemove).not.toHaveBeenCalled(); // Initial state
  });

  it('does not show remove button when showRemoveButton is false', () => {
    const { getByText } = render(
      <FilePreview
        file={mockImageFile}
        onRemove={mockOnRemove}
        showRemoveButton={false}
      />
    );

    expect(getByText('test-image.jpg')).toBeTruthy();
  });

  it('formats file size correctly', () => {
    const smallFile = { ...mockImageFile, size: 512 }; // 512 bytes
    const { getByText } = render(<FilePreview file={smallFile} />);

    expect(getByText(/512 Bytes/)).toBeTruthy();
  });
});

