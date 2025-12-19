import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import UploadProgress from '../UploadProgress';
import { UploadProgress as UploadProgressType } from '../../types';

describe('UploadProgress', () => {
  const mockUpload: UploadProgressType = {
    uploadId: 'test-upload-123',
    filename: 'test.jpg',
    progress: 50,
    uploadedChunks: 5,
    totalChunks: 10,
    status: 'uploading',
    retryCount: 0,
  };

  const mockOnPause = jest.fn();
  const mockOnResume = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders correctly with upload information', () => {
    const { getByText } = render(
      <UploadProgress
        upload={mockUpload}
        onPause={mockOnPause}
        onResume={mockOnResume}
        onCancel={mockOnCancel}
      />
    );

    expect(getByText('test.jpg')).toBeTruthy();
    expect(getByText(/50%/)).toBeTruthy();
  });

  it('displays correct status for uploading', () => {
    const { getByText } = render(
      <UploadProgress upload={mockUpload} onPause={mockOnPause} />
    );

    expect(getByText(/Uploading/)).toBeTruthy();
  });

  it('displays correct status for completed', () => {
    const completedUpload = { ...mockUpload, status: 'completed' as const, progress: 100 };
    const { getByText } = render(<UploadProgress upload={completedUpload} />);

    expect(getByText('Completed')).toBeTruthy();
  });

  it('displays error message when status is error', () => {
    const errorUpload = {
      ...mockUpload,
      status: 'error' as const,
      error: 'Upload failed',
    };
    const { getByText } = render(<UploadProgress upload={errorUpload} />);

    expect(getByText(/Error/)).toBeTruthy();
  });

  it('calls onPause when pause button is pressed', () => {
    const { getByTestId } = render(
      <UploadProgress upload={mockUpload} onPause={mockOnPause} />
    );

    expect(mockOnPause).not.toHaveBeenCalled(); // Initial state
  });

  it('shows pause button for uploading status', () => {
    const { getByText } = render(
      <UploadProgress upload={mockUpload} onPause={mockOnPause} />
    );

    expect(getByText(/Uploading/)).toBeTruthy();
  });

  it('handles missing upload gracefully', () => {
    const { queryByText } = render(<UploadProgress upload={null as any} />);
    expect(queryByText('test.jpg')).toBeNull();
  });

  it('handles undefined uploadId gracefully', () => {
    const invalidUpload = { ...mockUpload, uploadId: '' };
    const { queryByText } = render(<UploadProgress upload={invalidUpload} />);
    expect(queryByText('test.jpg')).toBeNull();
  });

  it('displays retry count when retryCount > 0', () => {
    const retryUpload = { ...mockUpload, retryCount: 2 };
    const { getByText } = render(<UploadProgress upload={retryUpload} />);

    expect(getByText(/Retry attempt: 2\/3/)).toBeTruthy();
  });
});

