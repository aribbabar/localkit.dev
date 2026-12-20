import { useState, useRef, useEffect } from "react";
import { InfoIcon } from "@phosphor-icons/react/dist/ssr/Info";
import { WaveformIcon } from "@phosphor-icons/react/dist/ssr/Waveform";
import {
  serialize,
  timecode,
  type Cue,
  type Format,
} from "../../lib/transcript";
import { decode } from "./decode";
import type { Reply, RequestData } from "./transcribe.worker";
import shared from "../ui/Shared.module.css";
import styles from "./AudioToTextTool.module.css";

const models = [
  {
    id: "tiny",
    title: "Fast",
    details: "Whisper Tiny · 41 MB",
    description:
      "Good for quick drafts of clear speech. More likely to miss or repeat words.",
  },
  {
    id: "base",
    title: "Balanced",
    details: "Whisper Base · 77 MB",
    description:
      "A good balance of speed, accuracy and download size for everyday recordings.",
  },
  {
    id: "small",
    title: "Whisper Small",
    details: "249 MB",
    description:
      "May help with difficult recordings. Uses more memory and takes longer to run.",
  },
];

const languages = [
  "Arabic",
  "Chinese",
  "Dutch",
  "English",
  "French",
  "German",
  "Hindi",
  "Italian",
  "Japanese",
  "Korean",
  "Polish",
  "Portuguese",
  "Russian",
  "Spanish",
  "Turkish",
  "Ukrainian",
];
const formats = ["txt", "srt", "vtt", "json"] as const;

export default function AudioToTextTool() {
  const [file, setFile] = useState<File>();
  const [media, setMedia] = useState<Blob>();
  const [url, setUrl] = useState("");
  const [model, setModel] = useState("base");
  const [language, setLanguage] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const [cues, setCues] = useState<Cue[]>([]);
  const [time, setTime] = useState(0);
  const player = useRef<HTMLAudioElement>(null);
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => {
    if (!media) return;
    const src = URL.createObjectURL(media);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [media]);

  function choose(next?: File) {
    setError("");
    if (
      next &&
      (!next.size ||
        !/\.(wav|mp3|m4a|ogg|flac|mp4|webm|mov|aac|opus)$/i.test(next.name))
    ) {
      setError("Choose a non-empty audio or video file in a supported format.");
      return;
    }
    setTime(0);
    setCues([]);
    setUrl("");
    setFile(next);
    setMedia(next);
  }

  function cancel() {
    job.current?.abort();
    job.current = null;
    setStatus("");
  }

  async function start() {
    if (!file || job.current) return;
    const controller = new AbortController();
    job.current = controller;
    const { signal } = controller;
    setError("");
    setStatus("Decoding audio…");
    try {
      const { audio, playback } = await decode(file, signal);
      if (signal.aborted) return;
      setMedia(playback);
      if (!audio.length) throw Error("Empty audio");
      if (!audio.some((n) => Math.abs(n) > 0.0001)) {
        setError("This recording appears to be silent.");
        cancel();
        return;
      }
      setStatus("Starting Whisper…");
      const worker = new Worker(
        new URL("./transcribe.worker.ts", import.meta.url),
        { type: "module" },
      );
      signal.addEventListener("abort", () => worker.terminate(), {
        once: true,
      });
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (signal.aborted) return;
        if ("status" in data) {
          setStatus(data.status);
          return;
        }
        if ("error" in data) setError(data.error);
        else if (!data.cues.length)
          setError(
            "No speech detected. Try another recording or choose the spoken language.",
          );
        else setCues(data.cues);
        cancel();
      };
      worker.onerror = () => {
        if (signal.aborted) return;
        setError("Couldn’t start Whisper. Reload the page and try again.");
        cancel();
      };
      worker.postMessage({ audio, model, language } satisfies RequestData, [
        audio.buffer,
      ]);
    } catch {
      if (signal.aborted) return;
      setError(
        "Couldn’t read the audio track. Try a shorter recording or convert it to WAV.",
      );
      cancel();
    }
  }

  function download(format: Format) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([serialize(cues, format)], {
        type:
          format === "json" ? "application/json" : "text/plain;charset=utf-8",
      }),
    );
    a.download = file!.name.replace(/\.[^.]+$/, "") + "." + format;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  return (
    <div className={styles.workspace}>
      {!file ? (
        <label
          className={[
            shared.dropZone,
            drag ? shared.dragActive : shared.dragIdle,
            styles.drop,
          ].join(" ")}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            choose(e.dataTransfer.files[0]);
          }}
        >
          <input
            type="file"
            className={shared.fileInput}
            aria-label="Choose audio or video"
            accept=".mp3,.wav,.m4a,.aac,.ogg,.opus,.flac,.mp4,.mov,.webm"
            onChange={(e) => choose(e.target.files?.[0])}
          />
          <span className={shared.uploadBadge}>
            <WaveformIcon className={shared.uploadIcon} aria-hidden="true" />
          </span>
          <span className={shared.heading}>
            Drop audio or video here or{" "}
            <span className={shared.highlight}>browse</span>
          </span>
          <span className={shared.fileHint}>
            MP3, WAV, M4A, AAC, OGG, Opus, FLAC, MP4, MOV or WebM
          </span>
        </label>
      ) : (
        <div className={shared.panel}>
          <div className={shared.panelHeader}>
            <strong className={styles.name}>{file.name}</strong>
            <button
              className={shared.clearButton}
              disabled={!!status}
              onClick={() => choose()}
            >
              Remove
            </button>
          </div>
          {url && (
            <audio
              className={styles.player}
              ref={player}
              src={url}
              controls
              preload="metadata"
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            />
          )}
        </div>
      )}
      <div className={shared.panel}>
        <fieldset className={styles.models} disabled={!!status}>
          <legend className={shared.heading}>Transcription model</legend>
          <div className={styles.options}>
            {models.map(({ id, title, details, description }) => (
              <label className={styles.option} key={id}>
                <input
                  type="radio"
                  name="model"
                  value={id}
                  checked={model === id}
                  onChange={() => setModel(id)}
                  aria-label={title}
                  aria-describedby={id + "-details " + id + "-description"}
                />
                <span className={styles.modelTitle}>
                  {title}
                  {id === "base" && (
                    <span className={styles.recommended}>Recommended</span>
                  )}
                </span>
                <span id={id + "-details"} className={styles.details}>
                  {details}
                </span>
                <span id={id + "-description"} className={styles.description}>
                  {description}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className={styles.controls}>
          <label className={shared.fieldLabel}>
            Spoken language
            <select
              className={shared.select}
              disabled={!!status}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="">Detect automatically</option>
              {languages.map((l) => (
                <option key={l} value={l.toLowerCase()}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          {status ? (
            <button className={styles.start} onClick={cancel}>
              Cancel
            </button>
          ) : (
            <button
              className={styles.start}
              disabled={!file}
              onClick={() => {
                if (
                  !cues.length ||
                  window.confirm(
                    "Replace the current transcript and its edits?",
                  )
                )
                  void start();
              }}
            >
              {cues.length ? "Transcribe again" : "Transcribe"}
            </button>
          )}
        </div>
        <p className={styles.note} role="status">
          {status ||
            "Your browser downloads the selected model on first use and can cache it for later."}
        </p>
        <p className={styles.disclaimer}>
          <InfoIcon size={18} aria-hidden="true" />
          <span>
            <strong>Review your transcript before using it.</strong> Whisper can
            miss, repeat or add words, especially during pauses, in background
            noise or when people talk over each other.
          </span>
        </p>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </div>
      {!!cues.length && (
        <section className={shared.panel}>
          <div className={styles.header}>
            <h2 className={shared.sectionTitle}>Transcript</h2>
            <div className={styles.exports}>
              {formats.map((f) => (
                <button
                  key={f}
                  disabled={!cues.some((c) => c.text.trim())}
                  className={shared.secondaryButton}
                  onClick={() => download(f)}
                  aria-label={"Download " + f.toUpperCase()}
                >
                  {f.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <p className={styles.note}>
            Select a timestamp to play from there. Edit the text before
            downloading.
          </p>
          {cues.map(({ text, start, end }, i) => (
            <div
              key={i}
              className={styles.cue}
              data-active={time >= start && time < end}
            >
              <button
                onClick={() => {
                  const audio = player.current;
                  if (audio) {
                    audio.currentTime = start;
                    void audio
                      .play()
                      .catch(() =>
                        setError("Playback unavailable for this format."),
                      );
                  }
                }}
              >
                {timecode(start).slice(0, 8)}
              </button>
              <textarea
                aria-label={"Segment " + (i + 1)}
                rows={2}
                value={text}
                onChange={(e) =>
                  setCues(
                    cues.map((c, j) =>
                      i === j ? { ...c, text: e.target.value } : c,
                    ),
                  )
                }
              />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
