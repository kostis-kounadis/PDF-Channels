import React from 'react';
import { Layers, FileUp } from 'lucide-react';

export default function InspectorHeader({
  fileName,
  pageCount,
  pdfWidth,
  pdfHeight,
  onResetDocument,
  unit,
  onUnitChange
}) {
  const renderDimensions = () => {
    if (!pdfWidth || !pdfHeight) return null;
    let w = pdfWidth;
    let h = pdfHeight;
    let suffix = 'pt';
    let precision = 0;

    if (unit === 'inch') {
      w = w / 72;
      h = h / 72;
      suffix = 'in';
      precision = 2;
    } else if (unit === 'mm') {
      w = (w / 72) * 25.4;
      h = (h / 72) * 25.4;
      suffix = 'mm';
      precision = 1;
    } else if (unit === 'cm') {
      w = (w / 72) * 2.54;
      h = (h / 72) * 2.54;
      suffix = 'cm';
      precision = 2;
    }

    return `${w.toFixed(precision)} × ${h.toFixed(precision)} ${suffix}`;
  };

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
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ textAlign: 'right', fontSize: '12px' }}>
                <div style={{ fontWeight: '600', color: 'var(--text-main)' }}>{fileName}</div>
                <div style={{ color: 'var(--text-muted)', fontSize: '11px', fontFamily: 'var(--font-mono)' }}>
                  {pageCount} Page | {renderDimensions()}
                </div>
              </div>
              
              <select 
                className="select-input" 
                value={unit} 
                onChange={(e) => onUnitChange(e.target.value)}
                title="Measurement Unit"
                style={{ marginLeft: '8px' }}
              >
                <option value="mm">mm</option>
                <option value="cm">cm</option>
                <option value="inch">inch</option>
                <option value="pt">pt</option>
              </select>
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
