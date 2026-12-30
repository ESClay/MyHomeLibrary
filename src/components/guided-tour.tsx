"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { saveTourProgress } from "@/app/(app)/tour-actions";
import { Button } from "@/components/ui/button";
import { GUIDES, TOUR_STEPS, whatStarts, type Step, type TourState } from "@/lib/guides";

type Run = { steps: Step[]; tour: boolean; guides: string[]; from: string };
type Box = { top: number; left: number; width: number; height: number };

/** How long a screen gets to show its target before the card settles in the middle. */
const WAIT_MS = 2500;
const PHONE = 768;

/** The sidebar and the phone's tabs are both in the DOM: take the one that is on screen. */
function visibleTarget(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)].find((el) => el.getClientRects().length > 0);
}

/** Sticky and fixed controls stay where they are however the page scrolls. */
function isPinned(el: HTMLElement) {
  for (let n: HTMLElement | null = el; n && n !== document.body; n = n.parentElement) {
    const p = getComputedStyle(n).position;
    if (p === "fixed" || p === "sticky") return true;
  }
  return false;
}

/** Below the target, else above, else beside it: the card must not cover what it is talking about. */
function place(box: Box, w: number, h: number): React.CSSProperties {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const gap = 14;
  const floor = vw < PHONE ? 76 : 12; // the phone's bottom tab bar
  const x = Math.min(Math.max(box.left + box.width / 2 - w / 2, 12), vw - w - 12);
  const y = Math.min(Math.max(box.top, 12), Math.max(12, vh - h - floor));
  const right = box.left + box.width + gap;
  if (box.left + box.width < vw / 3 && right + w <= vw - 12) return { left: right, top: y };
  if (box.top + box.height + gap + h <= vh - floor) return { left: x, top: box.top + box.height + gap };
  if (box.top - gap - h >= 12) return { left: x, top: box.top - gap - h };
  if (right + w <= vw - 12) return { left: right, top: y };
  if (box.left - gap - w >= 12) return { left: box.left - gap - w, top: y };
  // Nowhere clear: dock at the far end of the screen from the target.
  return box.top + box.height / 2 > vh / 2
    ? { left: x, top: "max(12px, env(safe-area-inset-top))" }
    : { left: x, bottom: `calc(env(safe-area-inset-bottom) + ${floor}px)` };
}

export function GuidedTour({ state, seen }: { state: TourState; seen: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const asked = useSearchParams().get("guide");
  const [run, setRun] = useState<Run | null>(null);
  const [index, setIndex] = useState(0);
  // What this visit has already dealt with, so a failed save or a stale prop never starts it twice.
  const [done, setDone] = useState<{ tour: boolean; guides: string[] }>({ tour: false, guides: [] });
  const [box, setBox] = useState<Box | null>(null);
  const [settled, setSettled] = useState(false);
  const [size, setSize] = useState({ w: 360, h: 240 });
  const card = useRef<HTMLDivElement>(null);
  const before = useRef<HTMLElement | null>(null);

  const now = whatStarts(done.tour ? "done" : state, [...seen, ...done.guides], pathname);
  const step = run?.steps[index];

  const start = useCallback(
    (kind: "tour" | string[]) => {
      const guides = kind === "tour" ? [] : GUIDES.filter((g) => kind.includes(g.id));
      const steps = kind === "tour" ? TOUR_STEPS : guides.flatMap((g) => g.steps);
      if (steps.length === 0) return;
      before.current = document.activeElement as HTMLElement | null;
      setIndex(0);
      setBox(null);
      setSettled(false);
      setRun({ steps, tour: kind === "tour", guides: guides.map((g) => g.id), from: window.location.pathname });
    },
    [],
  );

  // Starts: asked for by URL (?guide=tour or a guide id), else whatever is due on this page.
  const due = now?.kind === "tour" ? "tour" : now?.kind === "guides" ? now.guides.map((g) => g.id).join(",") : "";
  useEffect(() => {
    if (run) return;
    if (asked) window.history.replaceState(null, "", window.location.pathname);
    const what = asked ?? due;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- opening is a reaction to the URL and the DOM, client only
    if (what) start(what === "tour" ? "tour" : what.split(","));
  }, [run, asked, due, start]);

  useEffect(() => {
    if (step && window.location.pathname !== step.path) router.push(step.path);
  }, [step, router]);

  // Waits for the step's target, brings it into view and follows it while the page moves underneath.
  useEffect(() => {
    if (!step) return;
    const since = performance.now();
    let frame = 0;
    let last = "";
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const el = window.location.pathname === step.path ? visibleTarget(step.target) : undefined;
      if (!el) {
        if (performance.now() - since > WAIT_MS) {
          last = "";
          setBox(null);
          setSettled(true);
        }
        return;
      }
      let r = el.getBoundingClientRect();
      const phone = window.innerWidth < PHONE;
      const top = phone ? 76 : 24;
      const bottom = window.innerHeight - (phone ? (card.current?.offsetHeight ?? 240) + 96 : 24);
      if ((r.top < top || r.bottom > bottom) && !isPinned(el)) {
        window.scrollBy({ top: r.top - top, behavior: "instant" });
        r = el.getBoundingClientRect();
      }
      const next = { top: r.top - 6, left: r.left - 6, width: r.width + 12, height: r.height + 12 };
      const key = Object.values(next).map(Math.round).join();
      if (key !== last) {
        last = key;
        setBox(next);
        setSettled(true);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [step]);

  useLayoutEffect(() => {
    const el = card.current;
    if (el && (el.offsetWidth !== size.w || el.offsetHeight !== size.h)) setSize({ w: el.offsetWidth, h: el.offsetHeight });
  }, [run, index, settled, size.w, size.h]);

  useEffect(() => {
    if (settled) card.current?.focus({ preventScroll: true });
  }, [index, settled]);

  const modal = useCallback((el: HTMLDialogElement | null) => {
    if (!el) return;
    if (!el.open) el.showModal();
    // The page behind must not be scrolled by hand; the tour still scrolls it to each target.
    document.documentElement.style.overflow = "hidden";
    // body's overflow-x-hidden would otherwise make body its own scroll box and unstick the sidebar and top bar.
    document.body.style.overflow = "visible";
    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

  function save(tour: boolean, guides: string[]) {
    setDone((d) => ({ tour: d.tour || tour, guides: [...d.guides, ...guides, ...(tour && state === "pending" ? GUIDES.map((g) => g.id) : [])] }));
    void saveTourProgress({ tour, guides }).catch(() => {}); // Not saved: it is still closed for this visit.
  }

  function close() {
    if (!run) return;
    save(run.tour, run.guides);
    setRun(null);
    const back = before.current;
    (back?.isConnected && back !== document.body ? back : document.querySelector<HTMLElement>("main a, main button"))?.focus({ preventScroll: true });
    if (window.location.pathname !== run.from) router.push(run.from);
  }

  function go(to: number) {
    setSettled(false);
    setIndex(to);
  }

  const last = !!run && index === run.steps.length - 1;

  return (
    <>
      {!run && now?.kind === "offer" && (
        <div role="status" data-testid="tour-offer" className="mx-auto mb-5 flex w-full max-w-5xl items-center gap-3 rounded-[10px] border border-gilt/50 bg-accent/60 py-2 pr-2 pl-4 text-sm print:hidden">
          <p className="min-w-0 flex-1 text-pretty">New here or want a refresher? Take a short walkthrough of the app.</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              save(true, []);
              start("tour");
            }}
          >
            Start
          </Button>
          <Button type="button" size="icon" variant="ghost" onClick={() => save(true, [])} aria-label="Dismiss this notice">
            <X aria-hidden />
          </Button>
        </div>
      )}

      {run && step && (
        <dialog
          ref={modal}
          aria-labelledby="tour-title"
          aria-describedby="tour-body"
          // Escape skips. onClose covers a browser that closes the dialog without asking.
          onCancel={(e) => {
            e.preventDefault();
            close();
          }}
          onClose={close}
          className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0 text-foreground backdrop:bg-transparent print:hidden"
        >
          <div
            aria-hidden
            data-testid="tour-spotlight"
            data-target={box ? step.target : undefined}
            className={
              box
                ? "pointer-events-none fixed rounded-[10px] shadow-[0_0_0_200vmax_rgb(22_16_10/0.62)] ring-2 ring-[var(--brand-gilt)] transition-[top,left,width,height] duration-[var(--dur)] ease-[var(--ease)]"
                : "pointer-events-none fixed inset-0 bg-[rgb(22_16_10/0.62)]"
            }
            style={box ?? undefined}
          />
          <div
            ref={card}
            tabIndex={-1}
            data-testid="tour-card"
            data-settled={settled || undefined}
            className="panel fixed flex max-h-[calc(100dvh-24px)] w-[min(22.5rem,calc(100vw-24px))] flex-col gap-3 overflow-y-auto p-5 outline-none"
            style={{
              ...(box ? place(box, size.w, size.h) : { left: "50%", top: "50%", translate: "-50% -50%" }),
              opacity: settled ? 1 : 0,
            }}
          >
            <p className="eyebrow text-gilt">
              Step {index + 1} of {run.steps.length}
            </p>
            <h2 id="tour-title" className="text-xl leading-snug font-medium">
              {step.title}
            </h2>
            <p id="tour-body" className="text-[0.9375rem] leading-relaxed text-muted-foreground">
              {step.body}
            </p>
            <p className="sr-only" aria-live="polite">
              Step {index + 1} of {run.steps.length}: {step.title}. {step.body}
            </p>
            <div className="flex items-center gap-2 pt-1">
              {!last && (
                <Button type="button" variant="ghost" className="mr-auto -ml-3" onClick={close}>
                  Skip
                </Button>
              )}
              {index > 0 && (
                <Button type="button" variant="outline" className={last ? "ml-auto" : undefined} onClick={() => go(index - 1)}>
                  Back
                </Button>
              )}
              <Button type="button" className={last && index === 0 ? "ml-auto" : undefined} onClick={() => (last ? close() : go(index + 1))}>
                {last ? "Done" : "Next"}
              </Button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
