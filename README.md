# Ultimate File Suite

A local-first browser workspace for viewing, editing, previewing, converting and preparing files for ChatGPT. The product is a static web app: open `index.html` in a modern browser or deploy the repository with GitHub Pages.

## Main workspace

- **File library:** add individual files or entire folders, search by name, filter by category, inspect file metadata and remove files from the current session.
- **Code and text editor:** edit common source, markup, configuration, data and text formats. CodeMirror is loaded on demand for syntax-aware editing; a native text editor is used if it cannot load. Save changes in the workspace and download the edited copy.
- **Code preview:** HTML and SVG source can be previewed in a sandboxed frame. Other source types can be inspected in the editor.
- **Image studio:** preview images, adjust brightness, contrast and saturation, rotate and flip, then export an edited PNG, JPEG or WebP copy. Animated GIF editing is a still-frame workflow.
- **Document and spreadsheet views:** browser PDF preview; DOCX text extraction; PPTX and ODT text extraction; RTF plain-text view; CSV, TSV, XLS, XLSX and ODS table previews.
- **Audio and video:** native browser playback where the current browser supports the file's container and codec.
- **3D model studio:** preview STL, OBJ, GLB, glTF and PLY files, plus 3MF where the optional loader is available. Apply uniform scale and axis rotations, then export a transformed STL, OBJ or GLB copy. This is a transform/export workflow, not a full parametric CAD or mesh-sculpting editor.
- **Archive inspector:** inspect ZIP and EPUB package contents and extract individual entries as new library files.
- **Unknown formats:** show name, extension, MIME type, size and a hexadecimal/ASCII view of the first 4 KB. Unknown files remain downloadable.

## Conversion routes

The converter only enables routes implemented by the app:

| Source | Available outputs |
|---|---|
| Browser-decodable raster images and SVG | PNG, JPEG, WebP, PDF, STL, OBJ, GLB |
| Text and code | TXT, HTML, PDF; JSON input can be formatted as JSON |
| CSV / TSV | JSON, XLSX, HTML, TXT |
| XLS / XLSX / ODS | CSV, JSON, HTML, XLSX (where different from source) |
| PDF | Extracted TXT or a PNG of page 1 |
| DOCX | Extracted TXT or HTML |
| STL / OBJ / GLB / glTF / PLY / supported 3MF | STL, OBJ, GLB, PLY (where different from source) |

Conversions create new files in the library and leave the source file unchanged. Browser codec and decoder support affects which image/media files can be opened. Some glTF files rely on external texture or buffer files; GLB is generally the most portable single-file model format.

### Optional on-device library saving

The Settings panel includes **Remember library on this device**. It is off by default. When enabled, file copies and generated outputs are stored in the browser's IndexedDB database and restored on the next visit to the same browser profile. Turning the setting off clears the saved copies; clearing the library also clears the persisted library. Browser storage quotas and private-browsing restrictions can prevent saving, so keep independent backups of important files.

## ChatGPT preparation

- Combines selected images into labeled contact sheets with configurable layout, tile size, output format and size ceiling.
- Combines readable text and code into organized TXT bundles.
- Keeps other files in their original formats.
- Video frame storyboards are optional and off by default.
- Output groups can be reorganized using the selected plan's suggested batch size. This is a convenience setting, not a live check of ChatGPT account limits or an account connection.
- ZIP creation is not part of the default preparation workflow.

## Privacy and dependencies

File processing runs in the browser. The app does not upload selected file contents to a project backend. Some optional components (CodeMirror, Mammoth, SheetJS, PDF.js, JSZip, Three.js and jsPDF) are downloaded from public CDNs when the relevant tool is opened. Those library requests go to their respective CDNs; selected file contents are processed locally.

For maximum privacy, use a trusted network, review optional third-party library sources, and avoid opening untrusted HTML in a browser outside the sandboxed preview.

## Important format limitations

There is no universal lossless converter that can turn every file format into every other format. File types can contain different structures, codecs, formulas, metadata, embedded assets or proprietary features. Ultimate File Suite therefore offers only conversion routes with a defined implementation and identifies unsupported formats instead of pretending conversion succeeded.

Examples of features that are not currently implemented: STEP/IGES CAD import/export, full-fidelity DOC/PPT conversion, full Office layout editing, video/audio transcoding, arbitrary binary-to-document conversion, parametric CAD editing, mesh sculpting, and pixel-precise layer editing for PSD/AI projects. Unknown formats can still be downloaded and inspected at the byte level.

Some previews extract text or render only a simplified view. They are not replacements for the original application when exact layout, formulas, animation, signatures or editable document structure matters.

## Run locally or deploy

1. Open `index.html` in a current desktop browser.
2. For GitHub Pages, configure **Settings → Pages → Deploy from a branch**, select `main` and `/(root)`.
3. No build step is required. Optional format tools are fetched as needed from their listed CDNs.

The app is designed for desktop first but includes a responsive layout for mobile browsers. Large files and 3D scenes can consume substantial browser memory; performance depends on device hardware and available memory.
