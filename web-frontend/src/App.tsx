import React from 'react';
import UploadManager from './components/UploadManager';
import './App.css';

function App() {
  return (
    <div className="App">
      <header className="App-header">
        <h1>Media File Upload System</h1>
        <p>Upload images and videos with chunked upload support</p>
      </header>
      <main>
        <UploadManager />
      </main>
    </div>
  );
}

export default App;
