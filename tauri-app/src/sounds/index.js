/**
 * The recorded sounds of a break, made with OpenAI Sound for the landscapes of the app.
 *
 * A bed goes round without a seam: its file holds `seconds` of it, and LOOP_PAD more of the same on either side, so that
 * what an MP3 adds at its ends is never heard. A file of single sounds lists its `takes`, each [start, length] in seconds.
 */
export const LOOP_PAD = 0.5;

export const SOUNDS = {
  record: { url: new URL("./record.mp3", import.meta.url), seconds: 40 },
  rain: { url: new URL("./rain.mp3", import.meta.url), seconds: 30 },
  capsule: { url: new URL("./capsule.mp3", import.meta.url), seconds: 30 },
  train: { url: new URL("./train.mp3", import.meta.url), seconds: 30 },
};
