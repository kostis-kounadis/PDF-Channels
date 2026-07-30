import React, { useRef, useEffect, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import * as mupdf from 'mupdf';

const cmykToRgb = (c, m, y, k) => {
  const r = 255 * (1 - c / 255) * (1 - k / 255);
  const g = 255 * (1 - m / 255) * (1 - k / 255);
  const b = 255 * (1 - y / 255) * (1 - k / 255);
  return [r, g, b];
};

export default function CanvasPreview({
  pdfWidth,
  pdfHeight,
  plates,
  plateStates,
  plateObjects,
  zoom,
  onZoomChange,
  focusedPlateId,
  arrayBuffer
}) {
  const containerRef = useRef(null);
  const [layers, setLayers] = useState([]);
  const [isRendering, setIsRendering] = useState(false);

  // Initial Extraction & Rendering
  useEffect(() => {
    if (!containerRef.current || !pdfWidth || !pdfHeight || !arrayBuffer) return;
    
    setIsRendering(true);

    // Give UI time to show "Rendering..." state
    setTimeout(() => {
      try {
        const dpr = window.devicePixelRatio || 1;
        const scale = zoom * dpr;
        let ctm;
        try { ctm = mupdf.Matrix.scale(scale, scale); } 
        catch (e) { ctm = { a: scale, b: 0, c: 0, d: scale, e: 0, f: 0 }; }

        const spotPlates = plates.filter(p => p.type === 'spot');
        
        // Convert ArrayBuffer to binary string losslessly
        const uint8Array = new Uint8Array(arrayBuffer);
        let pdfString = '';
        const chunk = 65536;
        for (let i = 0; i < uint8Array.length; i += chunk) {
          pdfString += String.fromCharCode.apply(null, uint8Array.subarray(i, i + chunk));
        }
        
        // Helper to convert binary string back to ArrayBuffer losslessly
        const stringToArrayBuffer = (str) => {
          const buf = new Uint8Array(str.length);
          for (let i = 0; i < str.length; i++) {
            buf[i] = str.charCodeAt(i) & 0xff;
          }
          return buf.buffer;
        };

        // Helper to render a specific modified buffer
        const renderBufferToCMYK = (buf) => {
          const doc = mupdf.Document.openDocument(buf, "application/pdf");
          const page = doc.loadPage(0);
          const pixmap = page.toPixmap(ctm, mupdf.ColorSpace.DeviceCMYK, true, true);
          const width = pixmap.getWidth();
          const height = pixmap.getHeight();
          let samples;
          if (typeof pixmap.getPixels === 'function') samples = pixmap.getPixels();
          else if (typeof pixmap.getSamples === 'function') samples = pixmap.getSamples();
          else samples = pixmap.pixels || pixmap.samples;
          
          const copy = new Uint8ClampedArray(samples);
          pixmap.destroy();
          page.destroy();
          doc.destroy();
          return { samples: copy, width, height };
        };

        // 1. Base CMYK (ALL spots removed)
        let baseString = pdfString;
        spotPlates.forEach(spot => {
          // Escape regex specials and ensure it's followed by a PDF delimiter (space, slash, bracket, etc)
          const escapedName = spot.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const regex = new RegExp(`(\\[\\s*\\/Separation\\s*\\/${escapedName})(?=[\\s\\[\\]()<>/])[\\s\\S]+?(\\])`, 'g');
          baseString = baseString.replace(regex, "$1 /DeviceCMYK <</FunctionType 2/Domain[0 1]/C0[0 0 0 0]/C1[0 0 0 0]/N 1>> $2");
        });
        const baseResult = renderBufferToCMYK(stringToArrayBuffer(baseString));

        const newLayers = [];

        // Save base samples for CMYK dynamic toggling
        newLayers.push({
          id: 'base_cmyk',
          type: 'process',
          samples: baseResult.samples,
          width: baseResult.width,
          height: baseResult.height
        });

        // 2. Each Spot Color (Base + Spot) - Base
        for (const spot of spotPlates) {
          let spotString = pdfString;
          // Zero out ALL spots EXCEPT this one
          spotPlates.forEach(otherSpot => {
            if (otherSpot.name === spot.name) return;
            const escapedName = otherSpot.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(`(\\[\\s*\\/Separation\\s*\\/${escapedName})(?=[\\s\\[\\]()<>/])[\\s\\S]+?(\\])`, 'g');
            spotString = spotString.replace(regex, "$1 /DeviceCMYK <</FunctionType 2/Domain[0 1]/C0[0 0 0 0]/C1[0 0 0 0]/N 1>> $2");
          });
          
          const spotResult = renderBufferToCMYK(stringToArrayBuffer(spotString));
          
          // Diff it!
          const diffSamples = new Uint8ClampedArray(spotResult.samples.length);
          for (let i = 0; i < spotResult.samples.length; i += 5) {
             diffSamples[i] = Math.max(0, spotResult.samples[i] - baseResult.samples[i]); // C
             diffSamples[i+1] = Math.max(0, spotResult.samples[i+1] - baseResult.samples[i+1]); // M
             diffSamples[i+2] = Math.max(0, spotResult.samples[i+2] - baseResult.samples[i+2]); // Y
             diffSamples[i+3] = Math.max(0, spotResult.samples[i+3] - baseResult.samples[i+3]); // K
             
             // Alpha is based on whether there is any diff ink
             const totalInk = diffSamples[i] + diffSamples[i+1] + diffSamples[i+2] + diffSamples[i+3];
             diffSamples[i+4] = totalInk > 0 ? 255 : 0; 
          }

          newLayers.push({
            id: spot.id,
            type: 'spot',
            samples: diffSamples,
            width: spotResult.width,
            height: spotResult.height
          });
        }

        setLayers(newLayers);
      } catch (err) {
        console.error('MuPDF Render Error:', err);
      } finally {
        setIsRendering(false);
      }
    }, 50);

  }, [arrayBuffer, pdfWidth, pdfHeight, zoom]);

  // Effect to draw layers whenever layers or plateStates change
  useEffect(() => {
    if (!containerRef.current || layers.length === 0) return;
    
    // Clear all existing canvases
    while (containerRef.current.firstChild) {
      containerRef.current.removeChild(containerRef.current.firstChild);
    }

    const dpr = window.devicePixelRatio || 1;
    const displayWidth = Math.round(pdfWidth * zoom);
    const displayHeight = Math.round(pdfHeight * zoom);

    layers.forEach(layer => {
      // Check visibility (default visible)
      const state = plateStates[layer.id];
      const isVisible = state ? state.visible : true;
      
      // If single-plate focus is active, hide everything else
      if (focusedPlateId && focusedPlateId !== layer.id) {
         if (!state || !state.visible) return; // wait, if focused, ONLY the focused plate is drawn
         return; 
      }
      if (!isVisible && !focusedPlateId) return;

      const canvas = document.createElement('canvas');
      canvas.width = layer.width;
      canvas.height = layer.height;
      canvas.style.position = 'absolute';
      canvas.style.top = '0';
      canvas.style.left = '0';
      canvas.style.width = `${displayWidth}px`;
      canvas.style.height = `${displayHeight}px`;
      
      // Use multiply blending so they stack like ink
      // The base CMYK layer can just be normal (or multiply on white background)
      canvas.style.mixBlendMode = layer.type === 'process' ? 'normal' : 'multiply';
      
      const ctx = canvas.getContext('2d');
      const imgData = ctx.createImageData(layer.width, layer.height);
      const data = imgData.data;

      // Determine which process channels are active for the base layer
      // The IDs are 'C', 'M', 'Y', 'K'
      const cyanActive = focusedPlateId === 'C' || (!focusedPlateId && (plateStates['C'] ? plateStates['C'].visible : true));
      const magActive = focusedPlateId === 'M' || (!focusedPlateId && (plateStates['M'] ? plateStates['M'].visible : true));
      const yelActive = focusedPlateId === 'Y' || (!focusedPlateId && (plateStates['Y'] ? plateStates['Y'].visible : true));
      const blkActive = focusedPlateId === 'K' || (!focusedPlateId && (plateStates['K'] ? plateStates['K'].visible : true));

      let pxIdx = 0;
      for (let i = 0; i < layer.samples.length; i += 5) {
        let c = layer.samples[i];
        let m = layer.samples[i+1];
        let y = layer.samples[i+2];
        let k = layer.samples[i+3];
        const a = layer.samples[i+4];

        if (layer.type === 'process') {
          if (!cyanActive) c = 0;
          if (!magActive) m = 0;
          if (!yelActive) y = 0;
          if (!blkActive) k = 0;
          
          const rgb = cmykToRgb(c, m, y, k);
          data[pxIdx++] = rgb[0];
          data[pxIdx++] = rgb[1];
          data[pxIdx++] = rgb[2];
          data[pxIdx++] = 255;
        } else {
          // Spot layer
          if (a === 0) {
            data[pxIdx++] = 255;
            data[pxIdx++] = 255;
            data[pxIdx++] = 255;
            data[pxIdx++] = 0; // transparent
          } else {
            const rgb = cmykToRgb(c, m, y, k);
            data[pxIdx++] = rgb[0];
            data[pxIdx++] = rgb[1];
            data[pxIdx++] = rgb[2];
            // Instead of flat alpha, we use the density of the ink to modulate alpha?
            // Actually, for spot color difference, if we have ink, we just apply it fully and let CMYK->RGB handle lightness
            data[pxIdx++] = a;
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      containerRef.current.appendChild(canvas);
    });

  }, [layers, plateStates, focusedPlateId, zoom, pdfWidth, pdfHeight]);

  return (
    <main className="canvas-stage">
      {/* Zoom Toolbar */}
      <div className="stage-toolbar">
        <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
          Document Output: {Math.round(pdfWidth)} × {Math.round(pdfHeight)} pt @ {Math.round(zoom * 100)}%
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {isRendering && <span style={{fontSize: '12px', color: 'var(--accent-cyan)', marginRight: '16px'}}>Separating Plates...</span>}
          <button
            className="btn btn-secondary"
            style={{ padding: '4px 8px' }}
            onClick={() => onZoomChange(Math.max(0.25, zoom - 0.25))}
            title="Zoom Out"
          >
            <ZoomOut size={14} />
          </button>
          <span style={{ fontSize: '12px', minWidth: '45px', textAlign: 'center', fontFamily: 'var(--font-mono)' }}>
            {Math.round(zoom * 100)}%
          </span>
          <button
            className="btn btn-secondary"
            style={{ padding: '4px 8px' }}
            onClick={() => onZoomChange(Math.min(3.0, zoom + 0.25))}
            title="Zoom In"
          >
            <ZoomIn size={14} />
          </button>
          <button
            className="btn btn-secondary"
            style={{ padding: '4px 8px' }}
            onClick={() => onZoomChange(1.0)}
            title="Reset 100%"
          >
            <RotateCcw size={14} /> 100%
          </button>
        </div>
      </div>

      {/* Stage Viewport */}
      <div className="stage-viewport">
        <div className="canvas-wrapper" style={{ position: 'relative', width: Math.round(pdfWidth * zoom), height: Math.round(pdfHeight * zoom), background: '#fff' }}>
          <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'absolute' }} />
        </div>
      </div>
    </main>
  );
}
