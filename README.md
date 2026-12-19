# File Atelier — ChatGPT File Prep

A premium, browser-based file preparation tool. Processing happens locally in your browser; files are not uploaded to a server.

## Smart preparation

- **Images:** combines all selected images into as few clearly labeled contact sheets as possible. Each image keeps its aspect ratio, has a visible gap and filename, and sheets are automatically split when needed to stay below the configured size (19 MB by default).
- **Text and code:** combines recognized text/code files into one organized TXT file with clear source labels and paths.
- **Spreadsheets and documents:** CSV/TSV, PDF, DOCX, XLSX, PPTX and other supported document formats stay in their original formats because ChatGPT can already read them natively. They are not needlessly wrapped in ZIP files or converted into lossy formats.
- **Video:** the original video is kept intact, with optional storyboard sheets made from representative frames. This is a visual preview, not a video transcode.
- **Audio:** the original audio file is kept intact. Audio upload/transcription availability depends on the ChatGPT plan and selected model.
- **Other formats:** kept as original files rather than put in ZIP archives.

## Important limitations

There is no universal published ChatGPT maximum FPS or resolution for video uploads, and the allowed video containers/codecs can vary by client and account. File Atelier therefore does not guess a maximum or lower a video's quality. It preserves the source video and creates optional frame previews. If a future conversion is needed, it should use a verified target format and preserve the audio track.

Not every format can be combined into one file without changing its meaning. Native documents and media remain separate when that's the most reliable way for ChatGPT to read them. ZIP creation is not part of Smart mode.

## Advanced settings

Adjust image sheet size, layout, image quality, spacing, background, combined text size and video storyboard frame count/size. Defaults are chosen to favor legibility and high quality.

## Run it

Open `index.html` in a modern browser, or visit the GitHub Pages URL after Pages has been enabled:

https://pages01.github.io/ChatGPT-File-Combiner-Local/

## Enable GitHub Pages

In the repository, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, select **main** and **/(root)**, then save.

## ChatGPT limits

Current documented limits include 20 MB per image, 512 MB per document, 2 million tokens for text/document files, and approximately 50 MB for spreadsheets/CSVs. Audio/video access and limits vary by account, model and app. Check the current [OpenAI upload guidance](https://help.openai.com/en/articles/8555545-uploading-files-audio-and-videos-to-chatgpt) before relying on a particular limit.
