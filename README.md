# File Atelier — ChatGPT File Prep

File Atelier is a premium, browser-based file preparation tool. It runs on your device; it does not upload files to a server.

## What it does

- **Smart file detection:** identifies images, text/code, documents, audio, video and other formats, then prepares a useful set of outputs.
- **Image-first preview gallery:** shows image thumbnails, dimensions and file sizes. Tap an image to open a larger preview.
- **High-quality image contact sheets:** makes labeled sheets with visible gaps, keeps each image's aspect ratio, and never crops the tiles.
- **Size-aware splitting:** automatically divides image collections into multiple sheets under the configured image-size target (19 MB by default, below the commonly documented 20 MB image cap).
- **Untouched originals:** creates ZIP archives containing original images and other files. The originals are not recompressed or re-encoded.
- **Video previews:** can create contact sheets of selected video frames. These are preview images only; the original video remains unchanged.
- **Audio and video playback previews:** uses the browser's built-in media players when supported.
- **Readable text bundles:** combines recognized text and code formats into labeled text files with source paths.
- **Advanced smart settings:** customize image layout and quality, output limits, folder paths, manifest, video frame previews and more.

## Smart defaults

The recommended mode makes image sheets and archives of the original images, combines readable text files, and puts remaining file types into original-file ZIP archives. Video and audio are never transcoded. When needed, image previews can be downscaled for the sheet only; untouched originals remain in the image archive by default.

## Run it

Open `index.html` in a modern browser, or visit the GitHub Pages URL after Pages has been enabled:

https://pages01.github.io/ChatGPT-File-Combiner-Local/

## Enable GitHub Pages

In the repository, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, select **main** and **/(root)**, then save.

## Important upload notes

ChatGPT's upload limits and supported file types can vary by account, plan, model and app. A commonly documented image limit is 20 MB per image; this tool defaults to 19 MB sheets to leave some headroom. It uses a 480 MB target for ZIP archives to leave room below the general 512 MB per-file limit. Spreadsheet limits may be lower. Archives are containers: ChatGPT may require you to extract files before it can inspect their contents.

The browser creates contact sheets and previews locally. Some codecs, very large files, animated formats and document formats may not preview in every browser. Original source files are still preserved in the ZIP archive when that option is enabled.
