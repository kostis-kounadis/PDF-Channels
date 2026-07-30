import React from 'react';
import PlateControl from './PlateControl';
import OverprintBadge from './OverprintBadge';
import { Layers, Eye, EyeOff, RefreshCw, Cpu, CheckCircle2 } from 'lucide-react';

export default function Sidebar({
  plates,
  plateStates,
  onUpdatePlateState,
  focusedPlateId,
  onSetFocusedPlate,
  overprintInfo,
  enablePsEvaluator,
  onTogglePsEvaluator,
  onResetPlates
}) {
  const handleShowAll = () => {
    const next = {};
    plates.forEach(p => {
      next[p.id] = { visible: true, mode: 'color', opacity: 1.0, blendMode: 'multiply' };
    });
    onUpdatePlateState(next);
  };

  const handleHideAll = () => {
    const next = {};
    plates.forEach(p => {
      next[p.id] = { ...plateStates[p.id], visible: false };
    });
    onUpdatePlateState(next);
  };

  return (
    <aside className="inspector-sidebar">
      {/* Document & Overprint Inspector Summary */}
      <div className="sidebar-section">
        <div className="sidebar-title">
          <span>Prepress Overprint Inspector</span>
        </div>
        <OverprintBadge overprintInfo={overprintInfo} />
      </div>



      {/* Ink Separation Plates Section */}
      <div className="sidebar-section" style={{ flex: 1 }}>
        <div className="sidebar-title">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Layers size={14} />
            <span>Ink Separation Plates ({plates.length})</span>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              className="btn btn-secondary"
              style={{ padding: '2px 6px', fontSize: '10px' }}
              onClick={handleShowAll}
              title="Show All Plates"
            >
              <Eye size={10} /> All
            </button>
            <button
              className="btn btn-secondary"
              style={{ padding: '2px 6px', fontSize: '10px' }}
              onClick={handleHideAll}
              title="Hide All Plates"
            >
              <EyeOff size={10} /> None
            </button>
          </div>
        </div>



        {plates.map((plate) => (
          <PlateControl
            key={plate.id}
            plate={plate}
            state={plateStates[plate.id] || { visible: true, mode: 'color', opacity: 1.0, blendMode: 'multiply' }}
            onChange={(newState) => onUpdatePlateState({ [plate.id]: { ...(plateStates[plate.id] || {}), ...newState } })}
            isFocused={focusedPlateId === plate.id}
            onToggleFocus={() => onSetFocusedPlate(focusedPlateId === plate.id ? null : plate.id)}
          />
        ))}
      </div>
    </aside>
  );
}
