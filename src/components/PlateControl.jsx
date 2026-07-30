import React from 'react';
import { Eye, EyeOff, Sliders } from 'lucide-react';
import { getPlateDisplayColor } from '../services/colorTransform';

export default function PlateControl({
  plate,
  state,
  onChange,
  isFocused,
  onToggleFocus
}) {
  const colorInfo = getPlateDisplayColor(plate.id, plate.name);

  const handleToggleVisible = () => {
    onChange({ visible: !state.visible });
  };

  const handleToggleMode = () => {
    onChange({ mode: state.mode === 'color' ? 'grayscale' : 'color' });
  };

  const handleOpacityChange = (e) => {
    onChange({ opacity: parseFloat(e.target.value) });
  };

  const handleBlendChange = (e) => {
    onChange({ blendMode: e.target.value });
  };

  return (
    <div className={`plate-card ${isFocused ? 'focused' : ''}`}>
      <div className="plate-header">
        <div className="plate-info">
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={state.visible !== false}
              onChange={handleToggleVisible}
            />
            <span className="slider"></span>
          </label>

          <div
            className="color-swatch"
            style={{ backgroundColor: colorInfo.hex }}
            title={`Hex: ${colorInfo.hex}`}
          />

          <div>
            <div className="plate-name">{plate.name}</div>
            <div style={{ fontSize: '10px', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
              {plate.isProcess ? 'CMYK Process Plate' : `Spot Color (/Separation)`}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>


          <span className="plate-badge">
            {plate.isProcess ? 'CMYK' : 'SPOT'}
          </span>
        </div>
      </div>


    </div>
  );
}
