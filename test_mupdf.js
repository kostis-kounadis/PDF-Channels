import * as fs from 'fs';
import * as mupdf from 'mupdf';

const run = async () => {
    try {
        const buffer = fs.readFileSync('/Users/kkounadi/Desktop/Untitled-1.pdf');
        console.log("File read successfully, size:", buffer.length);
        
        // Open document
        const doc = mupdf.Document.openDocument(buffer, "application/pdf");
        console.log("Document opened, pages:", doc.countPages());
        
        const page = doc.loadPage(0);
        console.log("Page loaded");
        
        const ctm = mupdf.Matrix.identity;
        console.log("Rendering pixmap");
        // Simulate browser logic
        const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
        
        // Convert ArrayBuffer to binary string (latin1)
        const decoder = new TextDecoder('latin1');
        const pdfString = decoder.decode(new Uint8Array(arrayBuffer));
        
        // Helper to convert binary string back to ArrayBuffer
        const stringToArrayBuffer = (str) => {
          const buf = new Uint8Array(str.length);
          for (let i = 0; i < str.length; i++) {
            buf[i] = str.charCodeAt(i);
          }
          return buf.buffer;
        };

        const modifiedString = pdfString.replace(/(\[\s*\/Separation\s*\/bob)[\s\S]+?(\])/g, "$1 /DeviceCMYK <</FunctionType 2/Domain[0 1]/C0[0 0 0 0]/C1[0 0 0 0]/N 1>> $2");
        const modifiedBuffer = stringToArrayBuffer(modifiedString);
        
        const doc2 = mupdf.Document.openDocument(modifiedBuffer, "application/pdf");
        const page2 = doc2.loadPage(0);
        const pixmap2 = page2.toPixmap(mupdf.Matrix.identity, mupdf.ColorSpace.DeviceCMYK, true, true);
        const samples = pixmap2.getPixels();
        console.log("Samples extracted successfully, length:", samples.length);
        
        pixmap2.destroy();
        page2.destroy();
        doc2.destroy();
    } catch(e) {
        console.error("ERROR:", e);
    }
}

run();
