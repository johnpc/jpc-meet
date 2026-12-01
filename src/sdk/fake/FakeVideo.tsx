import { useEffect, useRef } from "react";

interface FakeVideoProps {
  label: string;
  seed: string;
  kind: "camera" | "content";
  paused?: boolean;
}

function hashSeed(seed: string): number {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function drawCameraFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  label: string,
  hue: number,
  t: number,
): void {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, `hsl(${hue} 45% 28%)`);
  grad.addColorStop(1, `hsl(${(hue + 40) % 360} 55% 18%)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const r = Math.min(w, h) * 0.22;
  const bob = Math.sin(t / 700) * r * 0.08;
  ctx.fillStyle = `hsl(${hue} 60% 70%)`;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2 - r * 0.2 + bob, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `hsl(${hue} 60% 55%)`;
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2 + r * 1.35 + bob, r * 1.6, r * 0.9, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = `${Math.max(14, r * 0.7)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const initials = label
    .split(/\s+/)
    .map((p) => p[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
  ctx.fillText(initials, w / 2, h / 2 - r * 0.2 + bob);
}

export function drawContentFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  paused: boolean,
): void {
  ctx.fillStyle = "#f6f7fb";
  ctx.fillRect(0, 0, w, h);
  const pad = w * 0.06;
  ctx.fillStyle = "#1f2a44";
  ctx.font = `bold ${Math.max(14, w * 0.045)}px system-ui, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("Q4 Roadmap — shared screen", pad, pad);
  const slide = Math.floor(t / 4000) % 3;
  for (let i = 0; i < 4; i++) {
    const y = pad * 2.6 + i * h * 0.12;
    ctx.fillStyle = i === slide ? "#3b82f6" : "#c9d1e3";
    ctx.fillRect(pad, y, w * (0.35 + 0.12 * ((i + slide) % 3)), h * 0.05);
  }
  ctx.fillStyle = "#e5e9f3";
  ctx.fillRect(w * 0.55, pad * 2.4, w * 0.39, h * 0.5);
  ctx.fillStyle = "#3b82f6";
  const barH = h * 0.5;
  for (let i = 0; i < 5; i++) {
    const v = (Math.sin(t / 900 + i) + 1) / 2;
    ctx.fillRect(w * 0.58 + i * w * 0.07, pad * 2.4 + barH * (1 - v), w * 0.05, barH * v);
  }
  const cx = w * (0.3 + 0.2 * Math.sin(t / 1300));
  const cy = h * (0.6 + 0.15 * Math.cos(t / 1700));
  ctx.fillStyle = "#111";
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 12, cy + 16);
  ctx.lineTo(cx + 4, cy + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#64748b";
  ctx.font = `${Math.max(11, w * 0.025)}px system-ui, sans-serif`;
  ctx.textAlign = "right";
  ctx.fillText(paused ? "PAUSED" : `slide ${slide + 1} / 3`, w - pad, h - pad * 1.5);
}

/**
 * Canvas stand-in for a <video> element. Animates at ~12 fps so screen
 * recordings show live motion without a real media stream.
 */
export function FakeVideo({ label, seed, kind, paused = false }: FakeVideoProps): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const hue = hashSeed(seed) % 360;
    let frame = 0;
    let last = 0;
    const start = performance.now();
    const draw = (now: number): void => {
      frame = requestAnimationFrame(draw);
      if (now - last < 80) return;
      last = now;
      const w = canvas.clientWidth || 320;
      const h = canvas.clientHeight || 180;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const t = paused ? 0 : now - start;
      if (kind === "content") drawContentFrame(ctx, w, h, t, paused);
      else drawCameraFrame(ctx, w, h, label, hue, t);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [label, seed, kind, paused]);

  return (
    <canvas
      ref={ref}
      className={`tile-video fake-video ${kind === "content" ? "tile-video--contain" : ""}`}
      data-testid="fake-video"
      data-kind={kind}
      aria-label={`${label} ${kind === "content" ? "shared screen" : "video"}`}
    />
  );
}
