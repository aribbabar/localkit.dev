---
title: "Audio to Text"
description: "Turn speech into an editable transcript and timed subtitles with Whisper in your browser."
tool: "audio-to-text"
accent: "blue"
icon: "Waveform"
lastUpdated: 2026-12-20
order: 5
---

## Transcribe a recording

1. Open [Audio to Text](/tools/audio-to-text/) and choose a recording. Supported formats include WAV, MP3, M4A, AAC, OGG, Opus, FLAC, MOV, WebM and MP4 with an audio track.
2. Start with **Balanced**. Choose **Fast** for a smaller download or **Whisper Small** for a larger model that can help with difficult speech.
3. Leave the language on automatic detection or select the spoken language if the model guesses incorrectly.
4. Select **Transcribe**. Keep the tab open until the transcript appears.

## Review and export

Select a timestamp to play the recording from that point. Edit any segment directly. Clearing a segment excludes it from downloads. Review names, numbers and quiet passages carefully. Whisper can miss speech or add words during pauses.

Choose **TXT** for plain text, **SRT** or **VTT** for subtitles, or **JSON** for text with start and end times in seconds. Download your work before removing the file or closing the tab.

## Downloads and privacy

LocalKit serves the speech engine and [Whisper](https://github.com/openai/whisper) model files. The quantized model weights are about 41 MB for Tiny, 77 MB for Base and 249 MB for Small. The browser may cache the model, subject to available storage. Some formats also need FFmpeg, which downloads on demand.

Audio decoding and transcription run on your device. The recording and transcript stay in the browser. WebGPU can accelerate transcription on compatible devices. The CPU fallback can take longer. Long recordings need more memory because the browser decodes the audio before processing it in overlapping sections. If memory runs low, try a shorter clip or the Fast model.
