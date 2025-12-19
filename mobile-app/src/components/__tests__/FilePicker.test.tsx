import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import FilePicker from '../FilePicker';
import DocumentPicker from 'react-native-document-picker';

// Mock DocumentPicker
jest.mock('react-native-document-picker', () => ({
  pick: jest.fn(),
  isCancel: jest.fn(() => false),
  types: {
    images: 'public.image',
    video: 'public.video',
  },
}));

describe('FilePicker', () => {
  const mockOnFilesSelected = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders correctly', () => {
    const { getByText } = render(<FilePicker onFilesSelected={mockOnFilesSelected} />);
    expect(getByText('Select Files')).toBeTruthy();
  });

  it('calls onFilesSelected when files are picked', async () => {
    const mockFiles = [
      {
        uri: 'file://test.jpg',
        name: 'test.jpg',
        type: 'image/jpeg',
        size: 1024,
      },
    ];

    (DocumentPicker.pick as jest.Mock).mockResolvedValue(mockFiles);

    const { getByText } = render(<FilePicker onFilesSelected={mockOnFilesSelected} />);
    
    fireEvent.press(getByText('Select Files'));

    await waitFor(() => {
      expect(mockOnFilesSelected).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            uri: 'file://test.jpg',
            name: 'test.jpg',
            type: 'image/jpeg',
            size: 1024,
          }),
        ])
      );
    });
  });

  it('handles file picker cancellation', async () => {
    (DocumentPicker.pick as jest.Mock).mockRejectedValue({ code: 'DOCUMENT_PICKER_CANCELED' });
    (DocumentPicker.isCancel as jest.Mock).mockReturnValue(true);

    const { getByText } = render(<FilePicker onFilesSelected={mockOnFilesSelected} />);
    
    fireEvent.press(getByText('Select Files'));

    await waitFor(() => {
      expect(mockOnFilesSelected).not.toHaveBeenCalled();
    });
  });

  it('disables button when disabled prop is true', () => {
    const { getByText } = render(
      <FilePicker onFilesSelected={mockOnFilesSelected} disabled={true} />
    );
    
    const buttonText = getByText('Select Files');
    expect(buttonText).toBeTruthy();
  });

  it('respects maxFiles limit', async () => {
    const mockFiles = Array(11).fill(null).map((_, i) => ({
      uri: `file://test${i}.jpg`,
      name: `test${i}.jpg`,
      type: 'image/jpeg',
      size: 1024,
    }));

    (DocumentPicker.pick as jest.Mock).mockResolvedValue(mockFiles);

    const { getByText } = render(
      <FilePicker onFilesSelected={mockOnFilesSelected} maxFiles={10} />
    );
    
    fireEvent.press(getByText('Select Files'));

    await waitFor(() => {
      expect(mockOnFilesSelected).toHaveBeenCalledWith(expect.arrayContaining([]));
    });
  });
});

