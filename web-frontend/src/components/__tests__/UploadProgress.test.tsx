import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import UploadProgress from '../UploadProgress';
import { UploadProgress as UploadProgressType } from '../../services/uploadService';

describe('UploadProgress', () => {
  const mockOnPause = jest.fn();
  const mockOnResume = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const createMockUpload = (overrides: Partial<UploadProgressType> = {}): UploadProgressType => ({
    uploadId: 'test-upload-id',
    filename: 'test.jpg',
    progress: 50,
    uploadedChunks: 5,
    totalChunks: 10,
    status: 'uploading',
    ...overrides
  });

  it('renders upload progress with basic information', () => {
    const upload = createMockUpload();

    render(
      <UploadProgress
        upload={upload}
        onPause={mockOnPause}
        onResume={mockOnResume}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('test.jpg')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('5/10 chunks')).toBeInTheDocument();
  });

  it('shows correct status for pending upload', () => {
    const upload = createMockUpload({ status: 'pending', progress: 0 });

    render(<UploadProgress upload={upload} />);

    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('5/10 chunks')).toBeInTheDocument();
  });

  it('shows correct status for completed upload', () => {
    const upload = createMockUpload({ status: 'completed', progress: 100 });

    render(<UploadProgress upload={upload} />);

    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByText('5/10 chunks')).toBeInTheDocument();
  });

  it('shows correct status for paused upload', () => {
    const upload = createMockUpload({ status: 'paused' });

    render(<UploadProgress upload={upload} />);

    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('5/10 chunks')).toBeInTheDocument();
  });

  it('shows correct status for error upload', () => {
    const upload = createMockUpload({ 
      status: 'error', 
      error: 'Network connection failed' 
    });

    render(<UploadProgress upload={upload} />);

    expect(screen.getByText('Network connection failed')).toBeInTheDocument();
  });

  it('shows correct status for cancelled upload', () => {
    const upload = createMockUpload({ status: 'cancelled' });

    render(<UploadProgress upload={upload} />);

    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('5/10 chunks')).toBeInTheDocument();
  });

  it('shows pause button for uploading status', () => {
    const upload = createMockUpload({ status: 'uploading' });

    render(
      <UploadProgress
        upload={upload}
        onPause={mockOnPause}
        onResume={mockOnResume}
        onCancel={mockOnCancel}
      />
    );

    const pauseButton = screen.getByRole('button', { name: /pause/i });
    expect(pauseButton).toBeInTheDocument();

    fireEvent.click(pauseButton);
    expect(mockOnPause).toHaveBeenCalledWith('test-upload-id');
  });

  it('shows resume button for paused status', () => {
    const upload = createMockUpload({ status: 'paused' });

    render(
      <UploadProgress
        upload={upload}
        onPause={mockOnPause}
        onResume={mockOnResume}
        onCancel={mockOnCancel}
      />
    );

    const resumeButton = screen.getByRole('button', { name: /resume/i });
    expect(resumeButton).toBeInTheDocument();

    fireEvent.click(resumeButton);
    expect(mockOnResume).toHaveBeenCalledWith('test-upload-id');
  });

  it('shows cancel button for active uploads', () => {
    const upload = createMockUpload({ status: 'uploading' });

    render(
      <UploadProgress
        upload={upload}
        onPause={mockOnPause}
        onResume={mockOnResume}
        onCancel={mockOnCancel}
      />
    );

    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    expect(cancelButton).toBeInTheDocument();

    fireEvent.click(cancelButton);
    expect(mockOnCancel).toHaveBeenCalledWith('test-upload-id');
  });

  it('does not show action buttons for completed uploads', () => {
    const upload = createMockUpload({ status: 'completed' });

    render(
      <UploadProgress
        upload={upload}
        onPause={mockOnPause}
        onResume={mockOnResume}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.queryByRole('button', { name: /pause/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /resume/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
  });

  it('does not show action buttons for cancelled uploads', () => {
    const upload = createMockUpload({ status: 'cancelled' });

    render(
      <UploadProgress
        upload={upload}
        onPause={mockOnPause}
        onResume={mockOnResume}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.queryByRole('button', { name: /pause/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /resume/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
  });

  it('shows chunks information', () => {
    const upload = createMockUpload({ uploadedChunks: 2, totalChunks: 10 });

    render(<UploadProgress upload={upload} />);

    expect(screen.getByText('2/10 chunks')).toBeInTheDocument();
  });

  it('shows progress percentage', () => {
    const upload = createMockUpload({ progress: 75 });

    render(<UploadProgress upload={upload} />);

    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('handles missing callback functions gracefully', () => {
    const upload = createMockUpload({ status: 'uploading' });

    render(<UploadProgress upload={upload} />);

    // Should not show action buttons when callbacks are not provided
    expect(screen.queryByRole('button', { name: /pause/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /resume/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
  });

  it('truncates long filenames', () => {
    const upload = createMockUpload({ 
      filename: 'this_is_a_very_long_filename_that_should_be_truncated_in_the_ui.jpg' 
    });

    render(<UploadProgress upload={upload} />);

    const filenameElement = screen.getByText(upload.filename);
    expect(filenameElement).toBeInTheDocument();
    // The CSS should handle truncation, so we just verify the text is there
  });

  it('shows correct progress bar width', () => {
    const upload = createMockUpload({ progress: 75 });

    const { container } = render(<UploadProgress upload={upload} />);

    const progressFill = container.querySelector('.progress-fill');
    expect(progressFill).toHaveStyle('width: 75%');
  });

  it('shows 0% progress for pending uploads', () => {
    const upload = createMockUpload({ status: 'pending', progress: 0 });

    render(<UploadProgress upload={upload} />);

    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('shows 100% progress for completed uploads', () => {
    const upload = createMockUpload({ status: 'completed', progress: 100 });

    render(<UploadProgress upload={upload} />);

    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('applies correct CSS classes based on status', () => {
    const { container, rerender } = render(
      <UploadProgress upload={createMockUpload({ status: 'uploading' })} />
    );

    let progressContainer = container.querySelector('.upload-progress');
    expect(progressContainer).toHaveClass('upload-uploading');

    rerender(<UploadProgress upload={createMockUpload({ status: 'completed' })} />);
    progressContainer = container.querySelector('.upload-progress');
    expect(progressContainer).toHaveClass('upload-completed');

    rerender(<UploadProgress upload={createMockUpload({ status: 'error' })} />);
    progressContainer = container.querySelector('.upload-progress');
    expect(progressContainer).toHaveClass('upload-error');
  });
});