/** One plain sheet over a whole screen while the camera compares black with white, or with a dot to look at on the edge
 * of the main screen (the one that starts at 0, 0). Any key or click ends it. */
const bus = new BroadcastChannel("eyecare");
bus.onmessage = ({ data }) => {
  if (data.type !== "cover") return;
  document.body.style.background = `rgb(${data.shade},${data.shade},${data.shade})`;
  document.getElementById("dot")?.remove();
  if (!data.dot || Math.abs(screenX) > 2 || Math.abs(screenY) > 2) return;
  const dot = Object.assign(document.createElement("div"), { id: "dot", className: data.dot });
  dot.append(document.createElement("i"), data.says);
  document.body.append(dot);
};
for (const kind of ["keydown", "pointerdown"]) addEventListener(kind, () => bus.postMessage({ type: "cover-stop" }));
