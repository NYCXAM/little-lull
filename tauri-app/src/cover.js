/** One plain sheet over a whole screen while the camera compares black with white. Any key or click ends it. */
const bus = new BroadcastChannel("eyecare");
bus.onmessage = ({ data }) => {
  if (data.type === "cover") document.body.style.background = `rgb(${data.shade},${data.shade},${data.shade})`;
};
for (const kind of ["keydown", "pointerdown"]) addEventListener(kind, () => bus.postMessage({ type: "cover-stop" }));
