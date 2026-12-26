import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// WCAG 2.x contrast, read straight from the token file so a palette change cannot skip the check.
const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");

function token(name: string): string {
  const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(css);
  if (!match?.[1]) throw new Error(`Token ausente: --${name}`);
  return resolve(match[1].trim());
}

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function toHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

/** Hex values and `color-mix(in srgb, A P%, B)`, which mixes the encoded channels linearly. */
function resolve(value: string): string {
  if (value.startsWith("#")) return value;
  const mix = /color-mix\(in srgb, (#[0-9a-f]{6}) (\d+)%, (#[0-9a-f]{6})\)/i.exec(value);
  if (!mix?.[1] || !mix[2] || !mix[3]) throw new Error(`Valor não suportado no teste: ${value}`);
  const p = Number(mix[2]) / 100;
  const a = rgb(mix[1]);
  const b = rgb(mix[3]);
  return toHex([0, 1, 2].map((i) => a[i]! * p + b[i]! * (1 - p)) as [number, number, number]);
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const SURFACES = ["color-background", "color-surface", "color-surface-elevated"];
const TEXT = [
  "color-text",
  "color-text-secondary",
  "color-text-muted",
  "color-accent",
  "color-status-neutral",
  "color-status-danger",
  "color-status-positive",
  "color-status-info",
  "color-status-inactive",
  "color-body-bcb",
  "color-body-cmn",
  "color-body-cvm",
];

describe("palette contrast (WCAG AA)", () => {
  it.each(TEXT)("%s reads at 4.5:1 or more on every surface", (fg) => {
    for (const bg of SURFACES) expect(ratio(token(fg), token(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps ink text readable on Signal and on each body color", () => {
    for (const bg of ["color-accent", "color-body-bcb", "color-body-cmn", "color-body-cvm"]) {
      expect(ratio(token("color-accent-foreground"), token(bg))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps text readable on every map tile, light on levels 0–2 and ink on 3–4", () => {
    for (const level of [0, 1, 2]) expect(ratio(token("color-text"), token(`color-tile-${level}`))).toBeGreaterThanOrEqual(4.5);
    for (const level of [3, 4]) {
      expect(ratio(token("color-accent-foreground"), token(`color-tile-${level}`))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the alert panel text readable on its tinted background", () => {
    for (const fg of ["color-text", "color-text-secondary"]) {
      expect(ratio(token(fg), token("color-accent-soft"))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("gives control borders 3:1 against the surface", () => {
    expect(ratio(token("color-border-strong"), token("color-surface"))).toBeGreaterThanOrEqual(3);
  });
});
