'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/*
 * The homepage picture: scrolling pulls back from one line of code to a file,
 * then the whole project, which folds into a single page.
 * Drawn on one canvas so it stays smooth, and redrawn only on scroll or resize.
 */

const FILES: [name: string, tokens: number][] = [
    ['src/pack.ts', 412], ['src/index.ts', 286], ['src/server.ts', 540], ['src/config.ts', 198],
    ['src/routes/cart.ts', 920], ['src/routes/orders.ts', 1340], ['src/routes/products.ts', 1105], ['src/routes/users.ts', 870],
    ['src/lib/db.ts', 460], ['src/lib/auth.ts', 780], ['src/lib/email.ts', 350], ['src/lib/money.ts', 145],
    ['src/types/cart.ts', 120], ['src/types/order.ts', 165], ['tests/cart.test.ts', 1260], ['tests/orders.test.ts', 1580],
    ['tests/users.test.ts', 990], ['docs/setup.md', 640], ['docs/api.md', 2150], ['Dockerfile', 95],
    ['README.md', 720], ['package.json', 260], ['schema.sql', 830], ['tsconfig.json', 110],
];
const TOTAL = FILES.reduce((sum, f) => sum + f[1], 0);

const CODE = `import { drawTree } from './tree';
import type { File } from './types';

// Every file in, one page out
export const digest = pack(files);

export function pack(files: File[]) {
  const kept = files.filter(isText);
  const tree = drawTree(kept);
  const parts = [tree];

  for (const file of kept) {
    parts.push(header(file.path));
    parts.push(file.text);
  }

  return parts.join('\\n');
}

function isText(file: File) {
  return !file.bytes.includes(0);
}

function header(path: string) {
  return 'FILE: ' + path;
}`.split('\n');
const DIGEST = ['DIRECTORY STRUCTURE', ...FILES.map((f) => `  ${f[0]}`), '', 'FILE: src/pack.ts', ...CODE.slice(4, 9)];

const INK = '#F1EFE8', PAPER = '#171614', SHEET = '#22201D', RED = '#C8311A', FLARE = '#FF7A61', DIM = '#AAA79D';

// One sheet, in its own units; the camera scales everything.
const SHEET_W = 640, SHEET_H = 860, GAP = 70, FONT = 15, LINE = 21, LEFT = 44, TOP = 112, FOCUS = 4;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const span = (p: number, from: number, to: number) => ease(clamp((p - from) / (to - from)));
const short = (n: number) => (n < 1000 ? String(n) : `${(n / 1000).toFixed(1)}k`);

/** Fake code for the other sheets: [indent, width, isRed] per line, the same on every visit. */
const BARS = FILES.map((_, i) => {
    let s = (i + 1) * 7919;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    return Array.from({ length: 30 }, () => (rnd() < 0.14 ? null : ([Math.floor(rnd() * 3) * 28, 80 + rnd() * 330, rnd() < 0.16] as const)));
});

type View = { scale: number; x: number; y: number };

function paint(ctx: CanvasRenderingContext2D, W: number, H: number, p: number) {
    const narrow = W < 760;
    const cols = narrow ? 4 : W / H < 1.2 ? 5 : 6;
    const rows = Math.ceil(FILES.length / cols);
    const slot = Math.max(0, Math.floor(rows / 2) - 1) * cols + Math.floor(cols / 2) - 1;
    const gridPos = (i: number): [number, number] => {
        const k = i === 0 ? slot : i <= slot ? i - 1 : i;
        return [(k % cols) * (SHEET_W + GAP), Math.floor(k / cols) * (SHEET_H + GAP)];
    };
    const [ox, oy] = gridPos(0);
    const dx = LEFT, dy = TOP + FOCUS * LINE;

    // Four camera positions, each described by where the focus line lands on screen.
    const sheetAt = (scale: number, x: number, y: number): View => ({ scale, x: x + dx * scale, y: y + dy * scale });
    const s1 = Math.min((H * 0.8) / SHEET_H, (W * 0.9) / SHEET_W);
    const gw = cols * (SHEET_W + GAP) - GAP, gh = rows * (SHEET_H + GAP) - GAP;
    const s2 = Math.min((W * 0.94) / gw, (H * 0.84) / gh);
    const s3 = narrow ? Math.min((H * 0.52) / SHEET_H, (W * 0.8) / SHEET_W) : Math.min((H * 0.84) / SHEET_H, (W * 0.42) / SHEET_W);
    const line: View = { scale: ((narrow ? 2.3 : 1.42) * W) / (CODE[FOCUS].length * FONT * 0.6), x: Math.max(16, W * 0.04), y: H * (narrow ? 0.2 : 0.27) };
    const file = sheetAt(s1, (W - SHEET_W * s1) / 2, (H - SHEET_H * s1) / 2 - 20);
    const project = sheetAt(s2, (W - gw * s2) / 2 + ox * s2, (H - gh * s2) / 2 - 24 + oy * s2);
    const page = sheetAt(s3, narrow ? (W - SHEET_W * s3) / 2 : W * 0.27 - (SHEET_W * s3) / 2, narrow ? H * 0.06 : (H - SHEET_H * s3) / 2);

    const a = span(p, 0.05, 0.36), b = span(p, 0.42, 0.64), c = span(p, 0.7, 0.9);
    const blend = (f: (v: View) => number) => mix(mix(mix(f(line), f(file), a), f(project), b), f(page), c);
    const s = Math.exp(blend((v) => Math.log(v.scale))); // log scale, so the zoom feels even
    const tx = blend((v) => v.x) - (ox + dx) * s, ty = blend((v) => v.y) - (oy + dy) * s;

    ctx.fillStyle = RED;
    ctx.fillRect(0, 0, W, H);
    const others = clamp((p - 0.1) / 0.12); // the other lines appear once the headline has gone
    const done = span(p, 0.84, 0.92);

    for (let i = FILES.length - 1; i >= 0; i--) {
        const k = i ? ease(clamp((p - 0.68 - (i % 7) * 0.008) / 0.13)) : 0;
        const [gx, gy] = gridPos(i);
        const stack = (i % 5) * 7;
        const x = mix(gx, ox + stack, k) * s + tx, y = mix(gy, oy + stack, k) * s + ty;
        const w = SHEET_W * s, h = SHEET_H * s;
        if (x > W || y > H || x + w < 0 || y + h < 0) continue;

        ctx.fillStyle = 'rgba(70,12,4,.45)';
        ctx.fillRect(x + 9 * s, y + 9 * s, w, h);
        ctx.fillStyle = i === 0 && p < 0.1 ? PAPER : SHEET
        ctx.fillRect(x, y, w, h);

        const text = (t: string, yy: number, size: number, color: string, alpha: number) => {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = color;
            ctx.font = `500 ${size * s}px "IBM Plex Mono", monospace`;
            ctx.fillText(t, x + LEFT * s, y + yy * s);
        };

        if (i > 0) {
            text(FILES[i][0].split('/').pop()!, 66, 42, INK, 1);
            ctx.globalAlpha = 0.75;
            BARS[i].forEach((bar, j) => {
                if (!bar) return;
                ctx.fillStyle = bar[2] ? FLARE : DIM;
                ctx.fillRect(x + (LEFT + bar[0]) * s, y + (TOP + j * 24) * s, bar[1] * s, Math.max(1, 8 * s));
            });
        } else {
            if (done < 1) {
                text('pack.ts', 66, 34, INK, others * (1 - done));
                CODE.forEach((l, j) => {
                    const alpha = (j === FOCUS ? 1 : others) * (1 - done);
                    if (alpha <= 0) return;
                    text(l, TOP + j * LINE, FONT, l.trim().startsWith('//') ? DIM : INK, alpha);
                    const keyword = l.match(/^\s*(import type|import|export const|export function|const|function|return|for)\b/);
                    if (keyword) text(keyword[0], TOP + j * LINE, FONT, FLARE, alpha);
                });
            }
            if (done > 0) {
                text('shop-api-digest.txt', 66, 34, INK, done);
                DIGEST.forEach((l, j) => text(l, TOP + j * LINE, FONT, /^[A-Z]{4}/.test(l) ? FLARE : INK, done));
            }
        }
        ctx.globalAlpha = 1;
    }
}

/** `intro` covers the first screen; `outro` appears beside the finished page. */
export default function PullBack({ intro, outro }: { intro: ReactNode; outro: ReactNode }) {
    const track = useRef<HTMLElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const introRef = useRef<HTMLDivElement>(null);
    const outroRef = useRef<HTMLDivElement>(null);
    const caption = useRef<HTMLParagraphElement>(null);

    useEffect(() => {
        const cv = canvas.current!;
        const ctx = cv.getContext('2d')!;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)');
        let frame = 0;

        function draw() {
            frame = 0;
            const box = track.current;
            if (!box) return; // the page was closed between the scroll and this frame
            let p = clamp(-box.getBoundingClientRect().top / (box.offsetHeight - window.innerHeight));
            if (still.matches) p = p < 0.2 ? 0 : 1; // no camera movement: first frame, then the last
            paint(ctx, cv.clientWidth, cv.clientHeight, p);

            const introAlpha = clamp(1 - (p - 0.01) / 0.09);
            introRef.current!.style.opacity = String(introAlpha);
            introRef.current!.style.visibility = introAlpha ? 'visible' : 'hidden';
            outroRef.current!.style.opacity = p > 0.88 ? '1' : '0';
            outroRef.current!.style.visibility = p > 0.88 ? 'visible' : 'hidden';

            const tokens = p < 0.2 ? 9 : Math.round(mix(FILES[0][1], TOTAL, span(p, 0.44, 0.62)));
            const label = p < 0.2 ? 'One line of code' : p < 0.5 ? 'One file' : p < 0.7 ? 'Your whole project' : 'Folding into one page';
            caption.current!.textContent = `${label}: ${short(tokens)} tokens`;
            caption.current!.style.opacity = p > 0.12 && p < 0.86 ? '1' : '0';
        }
        const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
        function resize() {
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            cv.width = cv.clientWidth * dpr;
            cv.height = cv.clientHeight * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            draw();
        }

        const observer = new ResizeObserver(resize);
        observer.observe(cv);
        window.addEventListener('scroll', schedule, { passive: true });
        void document.fonts.load('500 16px "IBM Plex Mono"').then(schedule);
        return () => {
            observer.disconnect();
            window.removeEventListener('scroll', schedule);
            cancelAnimationFrame(frame);
        };
    }, []);

    return (
        <section ref={track} className="relative h-[520svh]">
            <div className="sticky top-0 h-[100svh] overflow-hidden bg-signal">
                <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
                <p ref={caption} aria-hidden className="absolute bottom-[4svh] left-1/2 -translate-x-1/2 whitespace-nowrap bg-ink px-5 py-3 font-semibold tabular-nums text-paper opacity-0 transition-opacity" />
                <div ref={outroRef} className="invisible absolute inset-x-4 bottom-[5svh] text-white opacity-0 transition-opacity duration-300 md:inset-x-auto md:bottom-auto md:right-[6vw] md:top-1/2 md:w-[40vw] md:max-w-[520px] md:-translate-y-1/2">
                    {outro}
                </div>
            </div>
            <div ref={introRef} className="absolute inset-x-0 top-0 flex h-[100svh] flex-col justify-between px-4 pb-[4svh] pt-5 sm:px-[4vw]">
                {intro}
            </div>
        </section>
    );
}