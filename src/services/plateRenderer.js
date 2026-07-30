import { getPlateDisplayColor, hexToRgb } from './colorTransform';

/**
 * Acrobat Pro Vector Plate Compositor
 * Draws objects exclusively on their assigned Process CMYK or Spot Color plates.
 * Unchecking a Spot Color plate hides ONLY the objects drawn with that Spot Color.
 */
export function renderPlatesToCanvas({
  targetCanvas,
  pdfWidth,
  pdfHeight,
  plates,
  plateStates,
  plateObjects = [],
  zoom = 1.0,
  focusedPlateId = null
}) {
  if (!targetCanvas) return;

  const ctx = targetCanvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;

  const displayWidth = Math.round(pdfWidth * zoom);
  const displayHeight = Math.round(pdfHeight * zoom);

  targetCanvas.width = displayWidth * dpr;
  targetCanvas.height = displayHeight * dpr;
  targetCanvas.style.width = `${displayWidth}px`;
  targetCanvas.style.height = `${displayHeight}px`;

  ctx.scale(dpr, dpr);

  const scaleX = displayWidth / pdfWidth;
  const scaleY = displayHeight / pdfHeight;

  // Clear main canvas with Paper White (#FFFFFF)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, displayWidth, displayHeight);

  // Extract process plate visibilities
  const isCyanVisible = (plateStates['C']?.visible !== false);
  const isMagentaVisible = (plateStates['M']?.visible !== false);
  const isYellowVisible = (plateStates['Y']?.visible !== false);
  const isBlackVisible = (plateStates['K']?.visible !== false);

  // Single-Plate Focus Mode
  if (focusedPlateId) {
    const focusedPlate = plates.find(p => p.id === focusedPlateId);
    const focusState = plateStates[focusedPlateId] || { mode: 'grayscale' };
    const isGrayscale = focusState.mode === 'grayscale';
    const colorInfo = getPlateDisplayColor(focusedPlateId, focusedPlate?.name || '');
    const { r: pr, g: pg, b: pb } = hexToRgb(colorInfo.hex);

    for (const obj of plateObjects) {
      let density = getObjectDensityForPlate(obj, focusedPlate);
      if (density <= 0) continue;

      ctx.save();
      ctx.globalAlpha = (obj.spotTint ?? 1.0) * density;

      if (isGrayscale) {
        const kInk = Math.round(255 * (1 - density));
        ctx.fillStyle = `rgb(${kInk}, ${kInk}, ${kInk})`;
      } else {
        ctx.fillStyle = `rgb(${pr}, ${pg}, ${pb})`;
      }

      drawVectorPath(ctx, obj, displayHeight, scaleX, scaleY);
      ctx.fill();
      ctx.restore();
    }
    return;
  }

  // Multi-Plate Compositing (Acrobat Pro Output Preview)
  for (const obj of plateObjects) {
    // Check if object is a Spot Color object
    if (obj.colorSpace === 'Separation' && obj.spotName) {
      // Find matching spot plate state
      const spotPlate = plates.find(p => !p.isProcess && p.name.trim().toUpperCase() === obj.spotName.trim().toUpperCase());
      const state = spotPlate ? (plateStates[spotPlate.id] || { visible: true }) : { visible: true };

      // IF SPOT PLATE IS UNCHECKED / HIDDEN -> DO NOT DRAW OBJECT!
      if (state.visible === false) {
        continue;
      }

      // Render visible Spot Color object
      const colorInfo = getPlateDisplayColor(spotPlate?.id || 'SPOT', obj.spotName);
      const { r: pr, g: pg, b: pb } = hexToRgb(colorInfo.hex);

      ctx.save();
      ctx.globalAlpha = (obj.spotTint ?? 1.0) * (state.opacity ?? 1.0);
      ctx.globalCompositeOperation = state.blendMode || 'multiply';
      ctx.fillStyle = state.mode === 'grayscale'
        ? `rgb(${Math.round(255 * (1 - obj.spotTint))}, ${Math.round(255 * (1 - obj.spotTint))}, ${Math.round(255 * (1 - obj.spotTint))})`
        : `rgb(${pr}, ${pg}, ${pb})`;

      drawVectorPath(ctx, obj, displayHeight, scaleX, scaleY);
      ctx.fill();
      ctx.restore();
    } else {
      // Process CMYK Object
      let { c, m, y, k } = obj.cmyk || { c: 0, m: 0, y: 0, k: 1 };
      if (!isCyanVisible) c = 0;
      if (!isMagentaVisible) m = 0;
      if (!isYellowVisible) y = 0;
      if (!isBlackVisible) k = 0;

      if (c === 0 && m === 0 && y === 0 && k === 0) continue;

      const r = Math.round(255 * (1 - c) * (1 - k));
      const g = Math.round(255 * (1 - m) * (1 - k));
      const b = Math.round(255 * (1 - y) * (1 - k));

      ctx.save();
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      drawVectorPath(ctx, obj, displayHeight, scaleX, scaleY);
      ctx.fill();
      ctx.restore();
    }
  }
}

function getObjectDensityForPlate(obj, plate) {
  if (!plate) return 0;
  if (plate.isProcess) {
    const cmyk = obj.cmyk || { c: 0, m: 0, y: 0, k: 0 };
    switch (plate.id.toUpperCase()) {
      case 'C': return cmyk.c;
      case 'M': return cmyk.m;
      case 'Y': return cmyk.y;
      case 'K': return cmyk.k;
    }
  } else {
    if (obj.spotName && obj.spotName.trim().toUpperCase() === plate.name.trim().toUpperCase()) {
      return obj.spotTint ?? 1.0;
    }
  }
  return 0;
}

function drawVectorPath(ctx, obj, displayHeight, scaleX, scaleY) {
  if (!obj.commands) return;

  ctx.beginPath();
  for (const cmd of obj.commands) {
    if (cmd.op === 're') {
      const rx = cmd.x * scaleX;
      const ry = displayHeight - (cmd.y + cmd.h) * scaleY;
      const rw = cmd.w * scaleX;
      const rh = cmd.h * scaleY;
      ctx.rect(rx, ry, rw, rh);
    } else if (cmd.op === 'm') {
      ctx.moveTo(cmd.x * scaleX, displayHeight - cmd.y * scaleY);
    } else if (cmd.op === 'l') {
      ctx.lineTo(cmd.x * scaleX, displayHeight - cmd.y * scaleY);
    } else if (cmd.op === 'h') {
      ctx.closePath();
    }
  }
}
