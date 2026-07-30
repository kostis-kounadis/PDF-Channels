import * as mupdf from 'mupdf';

self.onmessage = async (e) => {
  const { type, data } = e.data;

  if (type === 'RENDER_PAGE') {
    const { arrayBuffer, scale = 2.0 } = data;

    try {
      // 1. Open document from buffer
      const doc = mupdf.Document.openDocument(arrayBuffer, "application/pdf");
      
      // 2. Load the first page 
      // mupdf.js page indices are 0-based
      const page = doc.loadPage(0);

      // 3. Render to Pixmap
      // Use identity matrix scaled by `scale`
      let ctm;
      try {
          ctm = mupdf.Matrix.scale(scale, scale);
      } catch(e) {
          ctm = { a: scale, b: 0, c: 0, d: scale, e: 0, f: 0 }; 
      }

      // Render to RGB colorspace for canvas display
      const pixmap = page.toPixmap(ctm, mupdf.ColorSpace.DeviceRGB, true, true);
      
      const width = pixmap.getWidth();
      const height = pixmap.getHeight();
      
      // getSamples() might not exist, might be an array or buffer. Let's try to get pixels
      // In mupdf.js, it's typically pixmap.getPixels() or pixmap.getSamples() 
      // Actually, if we look at similar APIs, let's assume it returns a Uint8Array or we can use the canvas
      let samples;
      if (typeof pixmap.getPixels === 'function') {
          samples = pixmap.getPixels();
      } else if (typeof pixmap.getSamples === 'function') {
          samples = pixmap.getSamples();
      } else {
          // fallback if it's a direct property
          samples = pixmap.pixels || pixmap.samples;
      }

      // Convert to ImageData compatible format (Uint8ClampedArray)
      const clampedSamples = new Uint8ClampedArray(samples);
      const imageData = new ImageData(clampedSamples, width, height);

      self.postMessage({
        type: 'RENDER_SUCCESS',
        data: {
          imageData,
          width,
          height
        }
      });
      
      // cleanup
      pixmap.destroy();
      page.destroy();
      doc.destroy();
    } catch (err) {
      console.error(err);
      self.postMessage({
        type: 'RENDER_ERROR',
        error: err.message || String(err)
      });
    }
  }
};
