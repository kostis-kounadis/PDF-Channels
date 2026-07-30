import React from 'react';
import { ShieldAlert, ShieldCheck, Info } from 'lucide-react';

export default function OverprintBadge({ overprintInfo }) {
  if (!overprintInfo) return null;

  const { isOverprintPresent, hasOPFill, hasOPStroke, hasOPM, summary } = overprintInfo;

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        padding: '4px 10px',
        borderRadius: '6px',
        fontSize: '11px',
        fontWeight: '600',
        background: isOverprintPresent ? 'rgba(0, 229, 255, 0.12)' : 'rgba(255, 255, 255, 0.05)',
        border: `1px solid ${isOverprintPresent ? 'rgba(0, 229, 255, 0.3)' : 'rgba(255, 255, 255, 0.1)'}`,
        color: isOverprintPresent ? 'var(--accent-cyan)' : 'var(--text-muted)'
      }}
      title={summary}
    >
      {isOverprintPresent ? (
        <ShieldCheck size={14} color="var(--accent-cyan)" />
      ) : (
        <Info size={14} />
      )}
      <span>{isOverprintPresent ? 'Overprint Flags Active' : 'No Explicit /OP Flags'}</span>
      {isOverprintPresent && (
        <span style={{ opacity: 0.8, fontWeight: '400', fontFamily: 'var(--font-mono)' }}>
          ({[hasOPFill && 'Fill', hasOPStroke && 'Stroke', hasOPM && 'OPM1'].filter(Boolean).join(', ')})
        </span>
      )}
    </div>
  );
}
