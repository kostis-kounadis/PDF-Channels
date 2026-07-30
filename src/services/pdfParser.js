import pako from 'pako';

/**
 * Prepress Raw PDF Content Stream & Resource ColorSpace Parser
 * Extracts vector objects, paths, text, CMYK process inks, and Spot Colors (/Separation & /DeviceN)
 * mapping each object to its true ink plate layer.
 */
export async function parsePdfArrayBuffer(arrayBuffer) {
  try {
    const bytes = new Uint8Array(arrayBuffer);
    let binaryStr = '';
    const chunkSize = 8192;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binaryStr += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }

    // 1. Parse MediaBox / CropBox dimensions
    const pageDimensions = extractPageDimensions(binaryStr);

    // 2. Extract ColorSpace Dictionary (/Resources /ColorSpace)
    const colorSpaceMap = extractColorSpaceMap(binaryStr);

    // 3. Extract Spot Colors (/Separation & /DeviceN)
    const spotColors = extractSpotColors(binaryStr, colorSpaceMap);

    // 4. Overprint metadata inspection (/OP, /op, /OPM)
    const overprintInfo = inspectOverprintMetadata(binaryStr);

    // 5. MuPDF WASM will handle content streams and rendering.
    // We just return the metadata here.

    // 6. Build Plate Definitions
    const plates = [
      { id: 'C', name: 'Cyan', isProcess: true, type: 'process' },
      { id: 'M', name: 'Magenta', isProcess: true, type: 'process' },
      { id: 'Y', name: 'Yellow', isProcess: true, type: 'process' },
      { id: 'K', name: 'Black (Key)', isProcess: true, type: 'process' },
      ...spotColors.map((spot, idx) => ({
        id: `SPOT_${idx}`,
        name: spot.name,
        isProcess: false,
        type: 'spot',
        alternateSpace: spot.alternateSpace,
        rawName: spot.rawName
      }))
    ];

    return {
      success: true,
      pageCount: 1,
      width: pageDimensions.width,
      height: pageDimensions.height,
      renderWidth: pageDimensions.width * 2.0,
      renderHeight: pageDimensions.height * 2.0,
      plates,
      spotColors,
      overprintInfo
    };
  } catch (err) {
    console.error("PDF Prepress Parsing Error:", err);
    return {
      success: false,
      error: err.message || "Failed to parse PDF document streams."
    };
  }
}

/**
 * Extracts page dimensions from /MediaBox or /CropBox
 */
function extractPageDimensions(binaryStr) {
  const boxRegex = /\/(MediaBox|CropBox)\s*\[\s*([0-9.-]+)\s+([0-9.-]+)\s+([0-9.-]+)\s+([0-9.-]+)\s*\]/i;
  const match = boxRegex.exec(binaryStr);
  if (match) {
    const x1 = parseFloat(match[2]);
    const y1 = parseFloat(match[3]);
    const x2 = parseFloat(match[4]);
    const y2 = parseFloat(match[5]);
    return { width: Math.abs(x2 - x1) || 612, height: Math.abs(y2 - y1) || 792 };
  }
  return { width: 612, height: 792 }; // Default US Letter size
}

/**
 * Parses /Resources /ColorSpace dictionary mapping e.g. /CS1 -> Spot Color Name
 */
function extractColorSpaceMap(binaryStr) {
  const csMap = {};

  // Match /CS_Name [/Separation /SpotName /AlternateSpace ...]
  const csRegex = /\/([A-Za-z0-9_]+)\s*\[\s*\/(Separation|DeviceN)\s*\/([^\s\/\[\]()<>]+)\s*\/([^\s\/\[\]()<>]+)/g;
  let match;
  while ((match = csRegex.exec(binaryStr)) !== null) {
    const csAlias = match[1];
    const csType = match[2];
    const rawSpotName = match[3];
    const alternateSpace = match[4];
    const decodedSpotName = decodePdfName(rawSpotName);

    csMap[csAlias] = {
      type: csType,
      spotName: decodedSpotName,
      rawSpotName,
      alternateSpace
    };
  }

  return csMap;
}

/**
 * Extracts Spot Color names from PDF dictionary streams (/Separation & /DeviceN)
 */
function extractSpotColors(binaryStr, colorSpaceMap) {
  const spots = [];
  const foundNames = new Set();

  // First collect from colorSpaceMap
  for (const key in colorSpaceMap) {
    const cs = colorSpaceMap[key];
    if (cs.spotName && !['All', 'None', 'Cyan', 'Magenta', 'Yellow', 'Black'].includes(cs.spotName) && !foundNames.has(cs.spotName)) {
      foundNames.add(cs.spotName);
      spots.push({
        name: cs.spotName,
        rawName: cs.rawSpotName,
        alternateSpace: cs.alternateSpace
      });
    }
  }

  // Direct regex search for /Separation /SpotName
  const sepRegex = /\/Separation\s*\/([^\s\/\[\]()<>]+)\s*\/([^\s\/\[\]()<>]+)/g;
  let match;
  while ((match = sepRegex.exec(binaryStr)) !== null) {
    let rawName = match[1];
    let alternateSpace = match[2];
    let decodedName = decodePdfName(rawName);

    if (decodedName && !['All', 'None', 'Cyan', 'Magenta', 'Yellow', 'Black'].includes(decodedName) && !foundNames.has(decodedName)) {
      foundNames.add(decodedName);
      spots.push({
        name: decodedName,
        rawName,
        alternateSpace
      });
    }
  }

  return spots;
}



function decodePdfName(name) {
  if (!name) return '';
  return name.replace(/#([0-9A-Fa-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function inspectOverprintMetadata(binaryStr) {
  const hasOPFill = /\/OP\s+true/i.test(binaryStr);
  const hasOPStroke = /\/op\s+true/i.test(binaryStr);
  const hasOPM = /\/OPM\s+1/i.test(binaryStr);

  const isOverprintPresent = hasOPFill || hasOPStroke || hasOPM;

  return {
    isOverprintPresent,
    hasOPFill,
    hasOPStroke,
    hasOPM,
    summary: isOverprintPresent
      ? `Overprint flags detected (${[hasOPFill && 'Fill /OP', hasOPStroke && 'Stroke /op', hasOPM && 'OPM 1'].filter(Boolean).join(', ')})`
      : 'No explicit PDF overprint state flags found in ExtGState.'
  };
}
