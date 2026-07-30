# PDF Output Preview Tool — Honest Feasibility Assessment

## The Problem We Hit

Every approach so far has failed for one fundamental reason: **all browser-based PDF rendering engines flatten color spaces to sRGB before producing pixels**. Once that happens, the spot color information is irreversibly lost — you cannot decompose an RGB pixel back into its original CMYK + Spot contributions.

This is not a code bug. It is a **mathematical impossibility** — infinite CMYK/Spot combinations produce the same RGB value.

### What Failed and Why

| Attempt | Approach | Why It Failed |
|---------|----------|---------------|
| 1 | PDF.js render → pixel decomposition | RGB→CMYK is lossy and ambiguous |
| 2 | PDF.js `getOperatorList` → vector masking | `operatorList` discards color space metadata |
| 3 | Raw PDF stream tokenizer → vector paths | PDF spec is too complex for regex parsing (fonts, images, XObjects, transparency groups, clipping paths, etc.) |

---

## Critical Assessment: Can This Work?

### ❌ What CANNOT Work (Pure JS/Canvas)
Building an Acrobat-level Output Preview in pure JavaScript + Canvas is **not feasible**. Here's why:

1. **Canvas is sRGB-only** — HTML5 Canvas has no concept of CMYK, Separation, or DeviceN color spaces
2. **PDF rendering is a 20-year engineering effort** — Acrobat, MuPDF, Ghostscript each have millions of lines of C/C++ code handling every PDF edge case
3. **Font rendering, transparency groups, tiling patterns, Type 3 fonts, ICC profiles** — a regex tokenizer cannot handle these

### ✅ What CAN Work — MuPDF WASM (with a limitation)

**MuPDF** is an open-source C library (AGPL-licensed) that natively supports:
- CMYK rendering
- Spot color / Separation / DeviceN color spaces
- Overprint simulation
- Per-plate separation rendering (`fz_page_separations`, `fz_set_separation_behavior`)
- Output to PSD format with individual spot color planes

MuPDF has an official WASM build: the [`mupdf` npm package](https://www.npmjs.com/package/mupdf) (not the deprecated `mupdf-js`).

> [!IMPORTANT]
> **The limitation**: The MuPDF.js WASM binding (v1.28) does **NOT** currently expose the `fz_page_separations` / `fz_new_pixmap_from_page_with_separations` C API in its JavaScript interface. The JS `Page.toPixmap()` takes `(matrix, colorspace, alpha, showExtras)` — there is no separations parameter.

### The Viable Path Forward

Despite the JS API gap, there is a **realistic, achievable approach**:

#### Strategy: MuPDF WASM + PDFObject Metadata Extraction

1. **Use MuPDF WASM for faithful PDF rendering** — `page.toPixmap()` with `DeviceCMYK` colorspace renders the PDF accurately including overprint simulation (mode 1 is the default). This gives us a correct composite preview.

2. **Extract spot color metadata via `PDFObject` API** — MuPDF.js exposes `PDFDocument` / `PDFObject` / `PDFPage` which lets us walk the PDF's object tree directly. We can extract:
   - `/Separation` color space names
   - `/DeviceN` process color names
   - Overprint flags (`/OP`, `/op`, `/OPM`)
   - Alternate color space conversion functions

3. **For plate toggling** — Re-render the page multiple times with spot colors disabled:
   - Use `PDFObject` API to temporarily modify separation color spaces (set tint transform to output zero)
   - Or render to DeviceCMYK (which composites spots into CMYK equivalents), then render again with specific spots disabled
   - Diff the renders to isolate each plate's contribution

4. **Alternative: Use MuPDF's `DocumentWriter` to export as PSD** — if the WASM build includes the PSD writer, we can export with full separation planes and parse the PSD client-side to get individual plate data.

---

## Proposed Architecture (v2)

```
┌─────────────────────────────────────────────────────┐
│                     React UI                        │
│  ┌──────────┐  ┌───────────────┐  ┌──────────────┐  │
│  │ Drop Zone│  │ Plate Sidebar │  │ Canvas View  │  │
│  └──────────┘  │ ☑ C  ☑ M     │  │              │  │
│                │ ☑ Y  ☑ K     │  │  [Rendered]  │  │
│                │ ☑ Pantone 485│  │  [PDF Page ]  │  │
│                │ ☐ CutContour │  │              │  │
│                └───────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────┘
                        │
              ┌─────────┴──────────┐
              │  Web Worker         │
              │  (mupdf WASM)       │
              │                     │
              │  PDFDocument        │
              │  ├─ loadDocument()  │
              │  ├─ getPage()       │
              │  ├─ toPixmap(CMYK)  │
              │  └─ PDFObject tree  │
              │     └─ Extract spots│
              └─────────────────────┘
```

## Open Questions

> [!IMPORTANT]
> **Licensing**: MuPDF is AGPL-licensed. For a client-side-only tool with no distribution, this is fine for internal use. If you plan to distribute or commercialise, you'd need a commercial license from Artifex. Is this for internal use only?

> [!IMPORTANT]
> **Plate toggling accuracy**: The initial version will provide a faithful composite preview + accurate plate list. True per-plate toggling (like Acrobat's Output Preview) requires either:
> - (a) Multi-render diffing (slower but works now), or
> - (b) Waiting for Artifex to expose `fz_page_separations` in the JS API
>
> Is an accurate composite preview + plate metadata list acceptable as a first milestone, with plate toggling as a follow-up?

> [!WARNING]
> **WASM file size**: The MuPDF WASM binary is ~5-8MB. This is loaded client-side. Is this acceptable for your use case?

## Proposed Changes

### Phase 1: MuPDF WASM Foundation
- Scrap the current PDF.js + custom parser approach entirely
- Install `mupdf` npm package
- Set up a **Web Worker** to run MuPDF WASM (required — WASM is heavy and must not block the UI thread)
- Render pages using `page.toPixmap(matrix, DeviceCMYK, true)` → convert CMYK pixmap to sRGB for canvas display
- Extract spot color names by walking `PDFObject` tree for `/Separation` and `/DeviceN` entries

### Phase 2: Plate Metadata & Display
- Build the sidebar UI with accurate plate names
- Show overprint flags detected in the PDF
- Detect color overlaps between objects

### Phase 3: Plate Toggling (Multi-render approach)
- For each plate combination, re-render the PDF via the Web Worker
- Compare with/without specific spots to isolate contributions
- Cache renders for performance

## Verification Plan

### Manual Verification
- Load a test PDF with known spot colors (e.g., Pantone 485, CutContour)
- Verify the plate list matches Acrobat's Output Preview panel
- Verify the composite preview is visually faithful to the original PDF
- Compare plate toggling behavior with Acrobat
