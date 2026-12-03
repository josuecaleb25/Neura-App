import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { clampRevealOrigin, circularRevealKeyframes, revealRadius, THEME_REVEAL_EASING, THEME_REVEAL_MS, type RevealOrigin } from "./themeReveal";
import { resolveInitialTheme, THEME_STORAGE_KEY, type ThemeMode } from "./palettes";

type ViewTransitionLike = { ready: Promise<void>; finished: Promise<void>; skipTransition: () => void };
type TransitionDocument = Document & { startViewTransition?: (update: () => void) => ViewTransitionLike };
type ThemeContextValue = { theme: ThemeMode; setTheme: (theme: ThemeMode, origin?: RevealOrigin) => void };
const ThemeContext = createContext<ThemeContextValue | null>(null);

function themeSnapshot(theme: ThemeMode, appRoot: HTMLElement) {
  const overlay = document.createElement("div");
  overlay.className = "theme-reveal-fallback";
  overlay.dataset.theme = theme;
  overlay.setAttribute("aria-hidden", "true");
  overlay.inert = true;
  const snapshot = appRoot.cloneNode(true) as HTMLElement;
  snapshot.dataset.theme = theme;
  snapshot.querySelector(".theme-snapshot-reveal-active")?.classList.remove("theme-snapshot-reveal-active");
  const activeDialog = snapshot.querySelector<HTMLDialogElement>("dialog.settings-modal[open], dialog.neura-session-dialog[open]");
  activeDialog?.remove();
  overlay.append(snapshot);
  if (activeDialog) {
    overlay.classList.add("has-settings-dialog");
    const backdrop = document.createElement("div");
    backdrop.className = "theme-reveal-settings-backdrop";
    backdrop.setAttribute("aria-hidden", "true");
    backdrop.style.backgroundColor = "var(--settings-overlay)";
    overlay.append(backdrop, activeDialog);
  }
  return overlay;
}

function refreshThemeSnapshot(overlay: HTMLDivElement, theme: ThemeMode, appRoot: HTMLElement) {
  const fresh = themeSnapshot(theme, appRoot);
  overlay.classList.toggle("has-settings-dialog", fresh.classList.contains("has-settings-dialog"));
  overlay.replaceChildren(...Array.from(fresh.childNodes));
}

function readTheme(): ThemeMode {
  let saved: string | null = null;
  try { saved = localStorage.getItem(THEME_STORAGE_KEY); }
  catch { /* Fall back to the initial platform appearance. */ }
  return resolveInitialTheme(saved, window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(readTheme);
  const themeRef = useRef(theme);
  const transitionRef = useRef<ViewTransitionLike | null>(null);
  const themeAnimationRef = useRef<Animation | null>(null);
  const fallbackRef = useRef<{ overlays: HTMLDivElement[]; animation: Animation; observer: ResizeObserver | null; mutationObserver: MutationObserver; appRoot: HTMLElement } | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  const commit = useCallback((next: ThemeMode) => {
    themeRef.current = next;
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    const appRoot = document.getElementById("root");
    if (appRoot) appRoot.dataset.theme = next;
    try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* Storage can be disabled by the host. */ }
    setThemeState(next);
  }, []);

  const cancelInFlight = useCallback(() => {
    transitionRef.current?.skipTransition();
    transitionRef.current = null;
    resizeObserverRef.current?.disconnect();
    resizeObserverRef.current = null;
    themeAnimationRef.current?.cancel();
    themeAnimationRef.current = null;
    const fallback = fallbackRef.current;
    if (fallback) {
      fallback.observer?.disconnect();
      fallback.mutationObserver.disconnect();
      fallback.animation.cancel();
      fallback.overlays.forEach((overlay) => overlay.remove());
      fallback.appRoot.classList.remove("theme-snapshot-reveal-active");
      fallbackRef.current = null;
    }
    document.querySelector(".ardia-window")?.classList.remove("theme-snapshot-reveal-active");
    document.documentElement.classList.remove("theme-reveal-pending");
    document.documentElement.classList.remove("theme-reveal-css-fallback");
  }, []);

  const setTheme = useCallback((next: ThemeMode, requestedOrigin?: RevealOrigin) => {
    if (next === themeRef.current) return;
    cancelInFlight();
    const root = document.documentElement;
    const appRoot = document.getElementById("root");
    const rect = appRoot?.getBoundingClientRect();
    const width = Math.max(root.clientWidth, rect?.width ?? 0, 1);
    const height = Math.max(root.clientHeight, rect?.height ?? 0, 1);
    const viewportOrigin = requestedOrigin && rect
      ? { x: requestedOrigin.x - rect.left, y: requestedOrigin.y - rect.top }
      : requestedOrigin;
    let origin = clampRevealOrigin(viewportOrigin ?? { x: width / 2, y: height / 2 }, width, height);
    let radius = revealRadius(width, height, origin);
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const doc = document as TransitionDocument;
    const saveReveal = () => {
      root.style.setProperty("--theme-reveal-x", `${origin.x}px`);
      root.style.setProperty("--theme-reveal-y", `${origin.y}px`);
      root.style.setProperty("--theme-reveal-radius", `${radius}px`);
      root.style.setProperty("--theme-reveal-duration", `${THEME_REVEAL_MS}ms`);
      root.style.setProperty("--theme-reveal-easing", THEME_REVEAL_EASING);
    };
    const updateGeometry = () => {
      const currentRect = appRoot?.getBoundingClientRect();
      const nextWidth = Math.max(root.clientWidth, currentRect?.width ?? 0, 1);
      const nextHeight = Math.max(root.clientHeight, currentRect?.height ?? 0, 1);
      origin = clampRevealOrigin(viewportOrigin ?? { x: nextWidth / 2, y: nextHeight / 2 }, nextWidth, nextHeight);
      radius = revealRadius(nextWidth, nextHeight, origin);
      saveReveal();
      const frames = circularRevealKeyframes(origin, radius);
      (themeAnimationRef.current?.effect as KeyframeEffect | null)?.setKeyframes(frames);
      (fallbackRef.current?.animation.effect as KeyframeEffect | null)?.setKeyframes(frames);
    };

    if (reduce) { commit(next); return; }

    if (typeof doc.startViewTransition === "function") {
      saveReveal();
      let transitionObserver: ResizeObserver | null = null;
      if (typeof ResizeObserver !== "undefined") {
        transitionObserver = new ResizeObserver(updateGeometry);
        resizeObserverRef.current = transitionObserver;
        transitionObserver.observe(appRoot ?? root);
      }
      root.classList.remove("theme-reveal-css-fallback");
      root.classList.add("theme-reveal-pending");
      let transition: ViewTransitionLike;
      try { transition = doc.startViewTransition(() => flushSync(() => commit(next))); }
      catch {
        root.classList.remove("theme-reveal-pending");
        resizeObserverRef.current?.disconnect();
        resizeObserverRef.current = null;
        commit(next);
        return;
      }
      transitionRef.current = transition;
      let animation: Animation | null = null;
      void transition.ready.then(() => {
        if (transitionRef.current !== transition) return;
        try {
          const candidate = root.animate(
            circularRevealKeyframes(origin, radius),
            { duration: THEME_REVEAL_MS, easing: THEME_REVEAL_EASING, fill: "both", pseudoElement: "::view-transition-new(root)" } as KeyframeAnimationOptions,
          );
          if ((candidate.effect as KeyframeEffect | null)?.pseudoElement !== "::view-transition-new(root)") {
            candidate.cancel();
            throw new Error("Web Animations could not target the new View Transition layer");
          }
          animation = candidate;
          themeAnimationRef.current = animation;
          root.classList.remove("theme-reveal-pending");
        } catch {
          root.classList.remove("theme-reveal-pending");
          root.classList.add("theme-reveal-css-fallback");
        }
      }).catch(() => {});
      void transition.finished.catch(() => {}).finally(() => {
        if (transitionRef.current === transition) {
          transitionRef.current = null;
          if (resizeObserverRef.current === transitionObserver) {
            transitionObserver?.disconnect();
            resizeObserverRef.current = null;
          }
          animation?.cancel();
          if (themeAnimationRef.current === animation) themeAnimationRef.current = null;
          root.classList.remove("theme-reveal-pending");
          root.classList.remove("theme-reveal-css-fallback");
        }
      });
      return;
    }

    if (!appRoot || typeof appRoot.animate !== "function") { commit(next); return; }
    const oldOverlay = themeSnapshot(themeRef.current, appRoot);
    document.body.append(oldOverlay);
    const shellRoot = appRoot.querySelector<HTMLElement>(".ardia-window") ?? appRoot;
    if (appRoot.querySelector("dialog.settings-modal[open], dialog.neura-session-dialog[open]")) shellRoot.classList.add("theme-snapshot-reveal-active");
    flushSync(() => commit(next));
    const newOverlay = themeSnapshot(next, appRoot);
    newOverlay.style.clipPath = `circle(0px at ${origin.x}px ${origin.y}px)`;
    document.body.append(newOverlay);
    const animation = newOverlay.animate(
      circularRevealKeyframes(origin, radius),
      { duration: THEME_REVEAL_MS, easing: THEME_REVEAL_EASING, fill: "both" },
    );
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateGeometry);
    observer?.observe(appRoot);
    const mutationObserver = new MutationObserver(() => refreshThemeSnapshot(newOverlay, next, appRoot));
    mutationObserver.observe(appRoot, { subtree: true, childList: true, attributes: true, characterData: true });
    fallbackRef.current = { overlays: [oldOverlay, newOverlay], animation, observer, mutationObserver, appRoot: shellRoot };
    void animation.finished.catch(() => {}).finally(() => {
      observer?.disconnect();
      mutationObserver.disconnect();
      oldOverlay.remove(); newOverlay.remove();
      if (fallbackRef.current?.animation === animation) {
        shellRoot.classList.remove("theme-snapshot-reveal-active");
        fallbackRef.current = null;
      }
    });
  }, [cancelInFlight, commit]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    const appRoot = document.getElementById("root");
    if (appRoot) appRoot.dataset.theme = theme;
  }, [theme]);
  useEffect(() => () => cancelInFlight(), [cancelInFlight]);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider");
  return context;
}
