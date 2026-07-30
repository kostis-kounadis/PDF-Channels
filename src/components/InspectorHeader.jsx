import React from 'react';
import { Layers, FileUp } from 'lucide-react';

export default function InspectorHeader({
  fileName,
  pageCount,
  pdfWidth,
  pdfHeight,
  onResetDocument
}) {
  return (
    <header className="app-header">
      <div className="header-brand">
        <div className="brand-icon">
          <Layers size={18} />
        </div>
        <div>
          <h1 className="brand-title">PDF Prepress Inspector</h1>
          <div style={{ fontSize: '10px', color: 'var(--text-dim)' }}>
            Client-Side Spot Color & Subtractive Overprint Preview Engine
          </div>
        </div>
      </div>

      <div className="header-meta">
        {fileName && (
          <>
            <div style={{ textAlign: 'right', fontSize: '12px' }}>
              <div style={{ fontWeight: '600', color: 'var(--text-main)' }}>{fileName}</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '11px', fontFamily: 'var(--font-mono)' }}>
                {pageCount} Page | {Math.round(pdfWidth)} × {Math.round(pdfHeight)} pt
              </div>
            </div>

            <button className="btn btn-secondary" onClick={onResetDocument}>
              <FileUp size={14} /> Open Another PDF
            </button>
          </>
        )}
      </div>
    </header>
  );
}
