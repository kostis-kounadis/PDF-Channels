import React, { useState } from 'react';
import InspectorHeader from './components/InspectorHeader';
import DropZone from './components/DropZone';
import Sidebar from './components/Sidebar';
import CanvasPreview from './components/CanvasPreview';
import { parsePdfArrayBuffer } from './services/pdfParser';
import './styles/app.css';

export default function App() {
  const [fileName, setFileName] = useState('');
  const [pdfData, setPdfData] = useState(null);
  const [plateStates, setPlateStates] = useState({});
  const [focusedPlateId, setFocusedPlateId] = useState(null);
  const [zoom, setZoom] = useState(1.0);
  const [isLoading, setIsLoading] = useState(false);
  const [unit, setUnit] = useState('mm');

  // Handle PDF ArrayBuffer local file load
  const handleFileSelected = async (name, arrayBuffer) => {
    setIsLoading(true);
    setFileName(name);

    const result = await parsePdfArrayBuffer(arrayBuffer);
    if (result.success) {
      setPdfData({ ...result, arrayBuffer });
      
      // Initialize default plate states
      const initialStates = {};
      result.plates.forEach(p => {
        initialStates[p.id] = {
          visible: true,
          mode: 'color',
          opacity: 1.0,
          blendMode: 'multiply'
        };
      });
      setPlateStates(initialStates);
      setFocusedPlateId(null);
    } else {
      alert(`Error loading PDF: ${result.error}`);
    }
    setIsLoading(false);
  };

  // Update plate states partially
  const handleUpdatePlateState = (updates) => {
    setPlateStates(prev => ({
      ...prev,
      ...updates
    }));
  };

  const handleResetDocument = () => {
    setFileName('');
    setPdfData(null);
    setPlateStates({});
    setFocusedPlateId(null);
  };

  return (
    <div className="app-container">
      <InspectorHeader
        fileName={fileName}
        pageCount={pdfData?.pageCount}
        pdfWidth={pdfData?.width}
        pdfHeight={pdfData?.height}
        onResetDocument={handleResetDocument}
        unit={unit}
        onUnitChange={setUnit}
      />

      <div className="main-workspace">
        {pdfData ? (
          <>
            <Sidebar
              plates={pdfData.plates}
              plateStates={plateStates}
              onUpdatePlateState={handleUpdatePlateState}
              focusedPlateId={focusedPlateId}
              onSetFocusedPlate={setFocusedPlateId}
              overprintInfo={pdfData.overprintInfo}
              onResetPlates={() => {
                const reset = {};
                pdfData.plates.forEach(p => {
                  reset[p.id] = { visible: true, mode: 'color', opacity: 1.0, blendMode: 'multiply' };
                });
                setPlateStates(reset);
                setFocusedPlateId(null);
              }}
            />

            <CanvasPreview
              pdfWidth={pdfData.width}
              pdfHeight={pdfData.height}
              plates={pdfData.plates}
              plateStates={plateStates}
              plateObjects={pdfData.plateObjects}
              arrayBuffer={pdfData.arrayBuffer}
              zoom={zoom}
              onZoomChange={setZoom}
              focusedPlateId={focusedPlateId}
            />
          </>
        ) : (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
            <DropZone onFileSelected={handleFileSelected} isLoading={isLoading} />
          </div>
        )}
      </div>
    </div>
  );
}
