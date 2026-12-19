import { useState } from "react";
import TextConverterFields from "../ui/TextConverterFields";
import shared from "../ui/Shared.module.css";
import styles from "./PathConverterApp.module.css";

type SlashDirection = "forward" | "backward";

function convert(input: string, direction: SlashDirection): string {
  if (direction === "forward") return input.replace(/\\/g, "/");
  return input.replace(/\//g, "\\");
}

function detect(input: string): SlashDirection | null {
  const hasBack = input.includes("\\");
  const hasFwd = input.includes("/");
  if (hasBack && !hasFwd) return "backward";
  if (hasFwd && !hasBack) return "forward";
  return null;
}

export default function PathConverterApp() {
  const [input, setInput] = useState("");
  const [direction, setDirection] = useState<SlashDirection>("forward");
  const [manual, setManual] = useState(false);
  const output = convert(input, direction);

  function handleInput(value: string) {
    setInput(value);
    if (!value) {
      setManual(false);
      setDirection("forward");
    } else if (!manual) {
      const detected = detect(value);
      if (detected)
        setDirection(detected === "forward" ? "backward" : "forward");
    }
  }

  function chooseDirection(next: SlashDirection) {
    setManual(true);
    setDirection(next);
  }

  return (
    <TextConverterFields
      id="path"
      mode={direction}
      input={input}
      output={output}
      onInput={handleInput}
      inputLabel="Input path"
      placeholder="C:\Users\me\project\src\index.ts"
      onSwap={() => {
        setInput(output);
        chooseDirection(direction === "forward" ? "backward" : "forward");
      }}
    >
      <div
        className={shared.segments}
        role="group"
        aria-label="Output separator"
      >
        <button
          type="button"
          className={styles.option}
          aria-pressed={direction === "forward"}
          onClick={() => chooseDirection("forward")}
        >
          Forward slash <code aria-hidden="true">/</code>
        </button>
        <button
          type="button"
          className={styles.option}
          aria-pressed={direction === "backward"}
          onClick={() => chooseDirection("backward")}
        >
          Backslash <code aria-hidden="true">\</code>
        </button>
      </div>
    </TextConverterFields>
  );
}
