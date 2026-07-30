import React, { useState } from 'react';
import { UploadCloud, FileText, ShieldCheck } from 'lucide-react';

export default function DropZone({ onFileSelected, isLoading }) {
  const [isDragActive, setIsDragActive] = useState(false);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragActive(true);
  };

  const handleDragLeave = () => {
    setIsDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = (file) => {
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      alert('Please upload a valid PDF document.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      const arrayBuffer = evt.target.result;
      onFileSelected(file.name, arrayBuffer);
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <div
      className={`dropzone-container ${isDragActive ? 'drag-active' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <UploadCloud className="dropzone-icon" />
      <h2 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '8px' }}>
        Drop PDF File Here
      </h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '24px' }}>
        100% In-Browser Local Memory Parsing. Zero Server Uploads.
      </p>

      <label className="btn" style={{ cursor: 'pointer' }}>
        <FileText size={16} />
        Browse Local PDF
        <input
          type="file"
          accept="application/pdf"
          onChange={handleFileInput}
          style={{ display: 'none' }}
        />
      </label>

      <div style={{ marginTop: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-dim)' }}>
        <ShieldCheck size={14} color="var(--accent-cyan)" />
        FileReader & ArrayBuffer Sandboxed Memory
      </div>
    </div>
  );
}
