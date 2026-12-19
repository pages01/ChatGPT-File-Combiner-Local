# ChatGPT File Bundler

A browser-based utility for preparing multiple files as fewer ChatGPT uploads.

## Run it

Open [the live GitHub Pages site](https://pages01.github.io/ChatGPT-File-Combiner-Local/) after GitHub Pages has been enabled, or open `index.html` directly in a modern browser.

## Modes

- **ChatGPT-readable text:** combines readable text files into labeled `.txt` bundles with source paths.
- **Original files (ZIP):** preserves arbitrary file types in ZIP bundles without recompressing their contents.

All processing happens in your browser. Files are not uploaded to a server.

## Enable GitHub Pages

In the repository, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, select **main** and **/(root)**, then save. GitHub will publish the site at the URL above.

## Notes

Text mode does not extract content from PDFs, Office documents, images, audio, or video. Use ZIP mode to preserve those files; ChatGPT may require files to be extracted from a ZIP before it can inspect their contents. The bundle-size setting is a target, not a guarantee for every upload category.
