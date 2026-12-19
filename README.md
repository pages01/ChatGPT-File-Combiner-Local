# ChatGPT File Bundler

A local browser utility for preparing files for ChatGPT.

## Features

- **Readable text bundles:** combine supported text/code formats into labeled text files.
- **Original-file ZIP bundles:** preserve arbitrary file types without recompressing their contents.
- **Image contact sheets:** combine selected images into labeled, separated sheets. Each sheet is automatically split to stay below the chosen image-size target (19 MB by default, below ChatGPT's 20 MB image cap).
- **Original image archives:** untouched source images are also kept in ZIP archives, split into multiple archives when needed.
- **Advanced image controls:** sheet size, columns, JPEG fallback quality, spacing and layout controls.
- **Local-only processing:** files stay in your browser and are not uploaded to a server.

Image sheets preserve each image's aspect ratio and do not crop it. PNG is used first; if a single image cannot fit under the selected cap, the sheet version is scaled down only as needed. The original image is preserved in the ZIP archive. Animated images may appear as a still frame in a contact sheet; their original animation is preserved in the archive.

## Run it

Open `index.html` in a modern browser, or visit the GitHub Pages URL after Pages has been enabled:

https://pages01.github.io/ChatGPT-File-Combiner-Local/

## Enable GitHub Pages

In the repository, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, select **main** and **/(root)**, then save.

## Upload-limit notes

ChatGPT currently documents a 20 MB limit per image, 512 MB per document/presentation/audio file, and approximately 50 MB for spreadsheets/CSVs. Actual access depends on plan, account, file category and upload method. There is no published universal FPS or video-resolution ceiling for ChatGPT uploads, so this app preserves audio/video originals rather than re-encoding them to invented settings. A ZIP archive is a container; extract files when ChatGPT needs to inspect them directly.
