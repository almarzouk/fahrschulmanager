"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

const W = 600;
const H = 200;

function escapeXml(s: string) {
  return s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);
}

/**
 * Collects a signature as vector strokes and returns it as a small, plain SVG
 * (paths only). Keyboard users can sign with their typed name instead.
 */
export function SignaturePad({ onChange, typedName }: { onChange: (svg: string | null) => void; typedName: string }) {
  const { t, locale } = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<[number, number][][]>([]);
  const drawing = useRef(false);
  const [typed, setTyped] = useState(false);
  const [hasInk, setHasInk] = useState(false);

  const redraw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111827";
    for (const s of strokes.current) {
      ctx.beginPath();
      s.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (s.length === 1) ctx.lineTo(s[0][0] + 0.1, s[0][1] + 0.1);
      ctx.stroke();
    }
  }, []);

  const emit = useCallback(() => {
    if (!strokes.current.length) return onChange(null);
    const d = strokes.current
      .map((s) => s.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" "))
      .join(" ");
    onChange(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><path d="${d}" fill="none" stroke="#111827" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
  }, [onChange]);

  useEffect(() => {
    if (typed) {
      onChange(
        typedName.trim()
          ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><text x="20" y="120" font-family="cursive, serif" font-style="italic" font-size="56" fill="#111827">${escapeXml(typedName.trim())}</text></svg>`
          : null,
      );
    }
  }, [typed, typedName, onChange]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };

  const clear = () => {
    strokes.current = [];
    setHasInk(false);
    redraw();
    onChange(null);
  };

  return (
    <div className="grid gap-2">
      {typed ? (
        <div className="grid h-36 place-items-center rounded-lg border bg-white font-serif text-4xl text-gray-900 italic">{typedName || "…"}</div>
      ) : (
        <canvas
          ref={canvas}
          width={W}
          height={H}
          role="img"
          aria-label={t("complete.signature")}
          className="h-36 w-full touch-none rounded-lg border bg-white sm:h-44"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drawing.current = true;
            strokes.current.push([point(e)]);
            setHasInk(true);
            redraw();
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            strokes.current[strokes.current.length - 1].push(point(e));
            redraw();
          }}
          onPointerUp={() => {
            drawing.current = false;
            emit();
          }}
          onPointerCancel={() => {
            drawing.current = false;
            emit();
          }}
        />
      )}
      <div className="flex flex-wrap gap-2">
        {!typed ? (
          <Button type="button" variant="outline" size="sm" onClick={clear} disabled={!hasInk}>
            <Eraser aria-hidden /> {t("complete.clear")}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-pressed={typed}
          onClick={() => {
            setTyped((v) => !v);
            strokes.current = [];
            setHasInk(false);
            onChange(null);
          }}
        >
          <Type aria-hidden /> {locale === "de" ? (typed ? "Mit Finger unterschreiben" : "Mit Namen unterschreiben") : typed ? "Sign by hand" : "Sign with typed name"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{t("complete.signature_hint")}</p>
    </div>
  );
}
