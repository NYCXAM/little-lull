/** Stands in for the camera (?fake=4 runs four times as fast): somebody who does what each step asks. */
const wobble = (n) => (Math.random() - 0.5) * 2 * n;
let since = 0;
let step = -1;

export default function detect(t) {
  if (detect.step !== step) [step, since] = [detect.step, t];
  const s = (t - since) / 1000;
  const second = step === 1 || step === 5 || (step === 4 && s % 3 > 1.5);
  if (step === 6) return { luma: 110, exposure: 80, yaw: null, closed: null, iris: 0 };
  const lid = step === 2 && s > 1 && s < 16 && s % 1.5 < 0.2 ? 0.9 : 0.12;
  return {
    luma: (step === 7 && s > 4 ? 30 : 110) + wobble(3),
    exposure: 625,
    yaw: (second ? 38 : 2) + wobble(4),
    closed: lid + wobble(0.04),
    iris: (step === 3 ? 18 : 12) + wobble(0.4),
  };
}
