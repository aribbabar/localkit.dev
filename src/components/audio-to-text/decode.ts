// Decode at Whisper's sample rate, including the audio track of supported videos.
export async function decode(file: File, signal: AbortSignal) {
  const context = new OfflineAudioContext(1, 1, 16000);
  let buffer: AudioBuffer;
  let playback: Blob = file;
  try {
    buffer = await context.decodeAudioData(await file.arrayBuffer());
  } catch {
    signal.throwIfAborted();
    const { extract } = await import("./extract");
    playback = await extract(file, signal);
    buffer = await context.decodeAudioData(await playback.arrayBuffer());
  }
  const audio = new Float32Array(buffer.length);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < audio.length; i++)
      audio[i] += samples[i] / buffer.numberOfChannels;
  }
  return { audio, playback };
}
