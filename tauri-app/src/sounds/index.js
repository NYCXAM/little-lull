/**
 * The recorded sounds of a break, made with OpenAI Sound for the landscapes of the app.
 *
 * A bed goes round without a seam: its file holds `seconds` of it, and LOOP_PAD more of the same on either side, so that
 * what an MP3 adds at its ends is never heard. A file of single sounds lists its `takes`, each [start, length] in seconds.
 */
export const LOOP_PAD = 0.5;

export const SOUNDS = {
  // beds
  lake: { url: new URL("./lake.mp3", import.meta.url), seconds: 30 },
  ripples: { url: new URL("./ripples.mp3", import.meta.url), seconds: 30 },
  brook: { url: new URL("./brook.mp3", import.meta.url), seconds: 30 },
  boat: { url: new URL("./boat.mp3", import.meta.url), seconds: 30 },
  onsen: { url: new URL("./onsen.mp3", import.meta.url), seconds: 30 },
  onsenRiver: { url: new URL("./onsen-river.mp3", import.meta.url), seconds: 30 },
  garden: { url: new URL("./garden.mp3", import.meta.url), seconds: 30 },
  crickets: { url: new URL("./crickets.mp3", import.meta.url), seconds: 30 },
  rain: { url: new URL("./rain.mp3", import.meta.url), seconds: 30 },
  record: { url: new URL("./record.mp3", import.meta.url), seconds: 40 },
  capsule: { url: new URL("./capsule.mp3", import.meta.url), seconds: 30 },
  train: { url: new URL("./train.mp3", import.meta.url), seconds: 30 },
  // single sounds
  loon: { url: new URL("./loon.mp3", import.meta.url), takes: [[0.14, 5.16], [5.34, 5.26], [10.64, 5.36]] },
  sparrow: { url: new URL("./sparrow.mp3", import.meta.url), takes: [[0.14, 2.86], [3.04, 2.86], [5.94, 2.76], [8.74, 2.86]] },
  willow: { url: new URL("./willow.mp3", import.meta.url), takes: [[0.14, 1.56], [1.74, 1.76], [3.54, 1.46], [5.04, 1.36], [6.44, 1.86]] },
  hillBirds: { url: new URL("./hill-birds.mp3", import.meta.url), takes: [[0.14, 1.66], [1.84, 1.16], [3.04, 2.06], [5.14, 2.16], [7.34, 1.46], [8.84, 2.36]] },
  cuckoo: { url: new URL("./cuckoo.mp3", import.meta.url), takes: [[0.14, 6.26]] },
  whiteEye: { url: new URL("./white-eye.mp3", import.meta.url), takes: [[0.14, 3.06], [3.24, 1.76], [5.04, 3.16], [8.24, 0.96]] },
  bell: { url: new URL("./bell.mp3", import.meta.url), takes: [[0.14, 21.66]] },
  zither: { url: new URL("./zither.mp3", import.meta.url), takes: [[0.14, 13.41], [13.59, 11.31], [24.94, 8.21], [33.19, 12.71]] },
  bamboo: { url: new URL("./bamboo.mp3", import.meta.url), takes: [[0.14, 1.51], [1.69, 1.41], [3.14, 1.51], [4.69, 1.51]] },
};
