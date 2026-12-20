# Ultimate File Suite

A local-first browser workspace for viewing, editing, previewing, converting and preparing files for ChatGPT. The product is a static web app: open `index.html` in a modern browser or deploy the repository with GitHub Pages.

## Main workspace

- **File library:** add individual files or entire folders, search by name, filter by category, inspect file metadata and remove files from the current session.
- **Code and text editor:** edit common source, markup, configuration, data and text formats. CodeMirror is loaded on demand for syntax-aware editing; a native text editor is used if it cannot load. Save changes in the workspace and download the edited copy.
- **Code preview:** HTML and SVG source can be previewed in a sandboxed frame. Other source types can be inspected in the editor.
- **Image studio:** preview images, adjust brightness, contrast and saturation, rotate and flip, then export an edited PNG, JPEG or WebP copy. Animated GIF editing is a still-frame workflow.
- **Document and spreadsheet views:** browser PDF preview; DOCX text extraction; PPTX and ODT text extraction; RTF plain-text view; CSV, TSV, XLS, XLSX and ODS table previews.
- **Audio and video:** native browser playback where the current browser supports the file's container and codec.
- **3D model formats:** STL, OBJ, GLB, glTF and PLY files are recognized in the library, with 3MF support when its optional loader is available. Open these in the dedicated 3D Studio for inspection, scaling, rotation and transformed exports. This is not a full parametric CAD or mesh-sculpting editor.
- **3D Studio:** a dedicated workspace for image-to-mesh creation (heightmap reliefs, extruded artwork and lithophanes) plus a direct way to open library models in the 3D viewer. It is separate from the general-purpose Convert workspace.
- **Archive inspector:** inspect ZIP and EPUB package contents and extract individual entries as new library files.
- **Unknown formats:** show name, extension, MIME type, size and a hexadecimal/ASCII view of the first 4 KB. Unknown files remain downloadable.

## Conversion routes

The Convert workspace supports 3D model file conversion as well as ordinary document and media conversions. Select a 3D source file in the main converter, or use its dedicated 3D model shortcut to preselect a model. The 3D Studio is for building image-derived meshes and opening models for interactive viewing/transforms; it does not replace the format converter.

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

## Optional on-device AI assistant

The **AI Assist** workspace can optionally download `onnx-community/SmolLM2-360M-Instruct-ONNX` through Transformers.js. The app attempts WebGPU with a Q4F16 model (about 272 MB) when supported and falls back to a Q4 CPU/WASM model (about 388 MB). The download only begins when the user chooses **Download & enable AI**. Model weights are cached by the browser where supported. A user can unload the model from memory; this does not delete the browser cache.

The assistant can summarize, explain, suggest filenames, review code or extract next steps from supported text, code, CSV/TSV, PDF, DOCX and XLS/XLSX/ODS files. It extracts PDF text from the document text layer (it does not OCR scanned pages), DOCX text with Mammoth, and up to three sheets of spreadsheet content. It limits the text sent to the model to 6,500 characters per request. Model inference runs in the browser and file content is not sent to an AI server. The model/runtime must be downloaded from their public hosting services; after that, cached model files can be reused. This compact model is less capable than larger desktop models and its answers should be checked against the source.

## ChatGPT preparation

- Combines selected images into labeled contact sheets with configurable layout, tile size, output format and size ceiling.
- Combines readable text and code into organized TXT bundles.
- Keeps other files in their original formats.
- Video frame storyboards are optional and off by default.
- Output groups can be reorganized using the selected plan's suggested batch size. This is a convenience setting, not a live check of ChatGPT account limits or an account connection.
- ZIP creation is not part of the default preparation workflow.

## Privacy and dependencies

File processing runs in the browser. The app does not upload selected file contents to a project backend. Some optional components (CodeMirror, Mammoth, SheetJS, PDF.js, JSZip, Three.js, jsPDF and Transformers.js) are downloaded from public CDNs when the relevant tool is opened. The optional AI model weights are downloaded from Hugging Face only after the user explicitly starts the model download. Those library requests go to their respective CDNs; selected file contents are processed locally.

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
