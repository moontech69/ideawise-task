import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

test('renders media file upload heading', () => {
  render(<App />);
  const headingElement = screen.getByText(/Media File Upload System/i);
  expect(headingElement).toBeInTheDocument();
});
