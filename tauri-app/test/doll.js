// A drawn face for a made-up camera, so that no test opens a real one. Runs in the page. window.doll = { lid: 0 open .. 1 shut, x, y, size, look }
window.doll = { lid: 0, x: 320, y: 235, size: 1, look: 0 };
window.drawDoll = (g, W, H) => { const d = window.doll; g.save(); const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "#8b9296"); bg.addColorStop(1, "#5b6266"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.translate(d.x, d.y); g.scale(d.size, d.size);
  const el = (x, y, a, b, f, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fillStyle = f; g.fill(); };
  g.fillStyle = "#2d4a63"; g.beginPath(); g.moveTo(-210, 260); g.quadraticCurveTo(-170, 150, -50, 135); g.lineTo(50, 135); g.quadraticCurveTo(170, 150, 210, 260); g.fill();
  g.fillStyle = "#c08f74"; g.fillRect(-36, 80, 72, 75);
  el(0, -25, 102, 125, "#2a201b");
  const skin = g.createRadialGradient(-15, -10, 15, 0, 5, 125); skin.addColorStop(0, "#edc4a8"); skin.addColorStop(0.6, "#dba888"); skin.addColorStop(1, "#a87558"); el(0, 10, 82, 112, skin);
  el(-84, 8, 11, 24, "#c48f72"); el(84, 8, 11, 24, "#c48f72");
  g.fillStyle = "#2a201b"; g.beginPath(); g.moveTo(-84, -30); g.quadraticCurveTo(-60, -85, 10, -78); g.quadraticCurveTo(70, -80, 84, -30); g.quadraticCurveTo(95, -115, 0, -122); g.quadraticCurveTo(-95, -115, -84, -30); g.fill();
  for (const s of [-1, 1]) { el(s * 34, -8, 25, 15, "rgba(120,70,50,.35)");
    g.strokeStyle = "#33241c"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(s * 15, -30); g.quadraticCurveTo(s * 34, -40, s * 55, -29); g.stroke();
    const up = 11 * (1 - 2 * d.lid * 0.85); g.save(); g.beginPath(); g.moveTo(s * 16, -4); g.quadraticCurveTo(s * 34, -4 - up * 1.6, s * 52, -6); g.quadraticCurveTo(s * 34, 8, s * 16, -4); g.closePath(); g.fillStyle = "#f3efe9"; if (d.lid < 0.93) { g.fill(); g.clip(); el(s * 34, -5 + d.look, 8.6, 8.6, "#4a3020"); el(s * 34, -5 + d.look, 4, 4, "#0c0806"); el(s * 34 - 3, -8 + d.look, 1.8, 1.8, "#fff"); } g.restore();
    g.strokeStyle = "#2a1a12"; g.lineWidth = 3; g.beginPath(); g.moveTo(s * 15, -4); g.quadraticCurveTo(s * 34, -4 - up * 1.6, s * 53, -6); g.stroke(); }
  g.strokeStyle = "rgba(120,70,50,.6)"; g.lineWidth = 3; g.beginPath(); g.moveTo(-7, -10); g.quadraticCurveTo(-14, 25, -15, 36); g.stroke(); el(0, 34, 15, 11, "#dfae8f"); el(-7, 42, 4.5, 2.6, "#7a4634"); el(7, 42, 4.5, 2.6, "#7a4634");
  g.fillStyle = "#b45f55"; g.beginPath(); g.moveTo(-27, 68); g.quadraticCurveTo(-8, 59, 0, 63); g.quadraticCurveTo(8, 59, 27, 68); g.quadraticCurveTo(0, 88, -27, 68); g.fill(); g.strokeStyle = "#7c3a34"; g.lineWidth = 2; g.beginPath(); g.moveTo(-26, 68); g.quadraticCurveTo(0, 73, 26, 68); g.stroke();
  g.restore(); };
window.dollBlink = (ms = 220, depth = 1) => { const from = performance.now(); (window.real ??= []).push(Math.round(from)); const id = setInterval(() => { const k = (performance.now() - from) / ms; doll.lid = k >= 1 ? 0 : depth * (k < 0.35 ? k / 0.35 : k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5); if (k >= 1) clearInterval(id); }, 8); };
window.fakeCamera = (W = 640, H = 480) => { const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); setInterval(() => drawDoll(g, W, H), 33); drawDoll(g, W, H); window.dollCanvas = c; navigator.mediaDevices.getUserMedia = async () => c.captureStream(30); };
