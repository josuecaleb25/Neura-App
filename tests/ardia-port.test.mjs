import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";
import { createServer } from "vite";

const vite = await createServer({
  configFile: false,
  root: process.cwd(),
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
});
const [{ chromeLayout, pageFrame, peekHoldWidth, sidebarWidthLimit, sidebarTogglePosition }, { cubicBezier, easeInOutCubic, easeOutCubic, motionAt }, { EDGE_ARMED, EDGE_DISARMED, edgeSeen, revealAfterFocus, canShowPeek, peekMustStayOpen }, tokens, { SidebarSymbol }, theme, navigation, material] = await Promise.all([
  vite.ssrLoadModule("/src/ardia-port/layout.ts"),
  vite.ssrLoadModule("/src/ardia-port/motion.ts"),
  vite.ssrLoadModule("/src/ardia-port/peekState.ts"),
  vite.ssrLoadModule("/src/ardia-port/tokens.ts"),
  vite.ssrLoadModule("/src/ardia-port/SidebarSymbol.tsx"),
  vite.ssrLoadModule("/src/features/theme/palettes.ts"),
  vite.ssrLoadModule("/src/features/settings/lib/navigation.ts"),
  vite.ssrLoadModule("/src/ardia-port/material.ts"),
]);
after(() => vite.close());

test("default frame matches Ardia's inset and concentric radius", () => {
  assert.deepEqual(pageFrame(), {
    inset: 9,
    radius: 8.5,
    splitGap: 9,
    dockGap: 0,
    peek: { left: 9, top: 9, bottom: 9, radius: 8.5 },
  });
});

test("docked and hidden card geometry interpolates with the sidebar", () => {
  const docked = chromeLayout(800, 600, 190, 1, 0);
  assert.deepEqual(docked.card, { x: 190, y: 9, width: 601, height: 582 });
  assert.ok(Math.abs(docked.sidebar.x) < 1e-12);
  assert.deepEqual({ y: docked.sidebar.y, width: docked.sidebar.width, height: docked.sidebar.height }, { y: 0, width: 190, height: 600 });
  assert.equal(docked.resize?.x, 186);
  const hidden = chromeLayout(800, 600, 190, 0, 0);
  assert.deepEqual(hidden.card, { x: 9, y: 9, width: 782, height: 582 });
  assert.equal(hidden.sidebar, null);
  assert.equal(chromeLayout(800, 600, 190, 0.5, 0).card.x, 99.5);
});

test("Peek moves over a fixed content frame and respects source overrun and hold", () => {
  const atStart = chromeLayout(800, 600, 190, 0, 0.0001);
  const atEnd = chromeLayout(800, 600, 190, 0, 1);
  assert.deepEqual(atStart.card, atEnd.card);
  assert.equal(atStart.peek.x, 9 - (1 - 0.0001) * 202);
  assert.deepEqual(atEnd.peek, { x: 9, y: 9, width: 190, height: 582, radius: 8.5 });
  assert.equal(peekHoldWidth(190, 9), 239);
});

test("sidebar bounds preserve page room and source min/max widths", () => {
  assert.equal(sidebarWidthLimit(500), 190);
  assert.equal(sidebarWidthLimit(800), 400);
  assert.equal(sidebarWidthLimit(300), 160);
});

test("motion curves and retargeting use the source interpolation values", () => {
  const slide = cubicBezier(0.42, 0, 0.58, 1);
  assert.equal(slide(0), 0);
  assert.ok(Math.abs(slide(0.5) - 0.5) < 1e-8);
  assert.equal(slide(1), 1);
  assert.equal(easeOutCubic(0.5), 0.875);
  assert.equal(easeInOutCubic(0.5), 0.5);
  const current = motionAt(0, 1, 0.4, "slide");
  assert.equal(motionAt(current, 0, 0, "slide"), current);
  assert.ok(motionAt(current, 0, 0.1, "slide") < current);
});

test("Peek delay, animations, dock slide, and theme grain stay distinct source tokens", () => {
  assert.equal(tokens.PEEK_CLOSE_DELAY_MS, 200);
  assert.equal(tokens.PEEK_IN_MS, 150);
  assert.equal(tokens.PEEK_OUT_MS, 150);
  assert.equal(tokens.DOCK_SLIDE_MS, 200);
  assert.equal(tokens.DARK_GRAIN_OPACITY, 0.006);
  assert.equal(tokens.LIGHT_GRAIN_OPACITY, 0.05);
});

test("source symbol layer is generated at Ardia's 13 pt size in its 39 px SVG canvas", () => {
  const svg = SidebarSymbol();
  const group = svg.props.children;
  assert.equal(svg.props.viewBox, "0 0 39 39");
  assert.match(group.props.dangerouslySetInnerHTML.__html, /x="3\.16" y="6\.24" width="25\.67"/);
  assert.match(group.props.transform, /translate\(19\.452 19\.232\).*scale\(0\.54742 0\.54199\)/);
  assert.ok(Number(group.props.strokeWidth) > 1.5);
});

test("light and dark cards keep the existing Ardia palette surfaces", () => {
  const css = readFileSync("src/features/theme/palettes.css", "utf8");
  assert.match(css, /--shell-card-fill: rgba\(18,18,18,0\.5\)/);
  assert.match(css, /--shell-card-fill: rgba\(255,255,255,0\.7\)/);
});

test("edge activation rearms only after leaving both edge sources", () => {
  let arm = edgeSeen(EDGE_DISARMED, "strip", true);
  assert.equal(arm.armed, false);
  arm = edgeSeen(arm, "native", true);
  arm = edgeSeen(arm, "strip", false);
  assert.equal(arm.armed, false);
  arm = edgeSeen(arm, "native", false);
  assert.equal(arm.armed, true);
  assert.equal(revealAfterFocus(true, true, false), true);
  assert.equal(revealAfterFocus(true, false, false), false);
  assert.equal(EDGE_ARMED.armed, true);
  assert.equal(canShowPeek(true, false), true, "the first edge entry after hiding must be allowed");
  assert.equal(canShowPeek(false, false), false);
  assert.equal(canShowPeek(true, true), false);
  assert.equal(peekMustStayOpen(false, false, true, false), true, "the close timer must hold while native edge is active");
  assert.equal(peekMustStayOpen(false, false, false, true), true, "the close timer must hold while the 3px strip is active");
  assert.equal(peekMustStayOpen(false, false, false, false), false);
});

test("one SidebarToggle stays outside the sidebar on the visible content surface", () => {
  const dockedFrame = chromeLayout(800, 600, 190, 1, 0);
  const hiddenFrame = chromeLayout(800, 600, 190, 0, 0);
  const resizedFrame = chromeLayout(800, 600, 280, 1, 0);
  const peekMiddle = chromeLayout(800, 600, 190, 0, 0.5).peek;
  const peekEnd = chromeLayout(800, 600, 190, 0, 1).peek;
  assert.deepEqual(sidebarTogglePosition(dockedFrame.card, null), { left: 194, top: 20 });
  assert.deepEqual(sidebarTogglePosition(hiddenFrame.card, null), { left: 13, top: 20 });
  assert.deepEqual(sidebarTogglePosition(resizedFrame.card, null), { left: 284, top: 20 });
  assert.deepEqual(sidebarTogglePosition(hiddenFrame.card, peekMiddle), { left: 102, top: 20 });
  assert.deepEqual(sidebarTogglePosition(hiddenFrame.card, peekEnd), { left: 203, top: 20 });

  const dock = readFileSync("src/ardia-port/SidebarDock.tsx", "utf8");
  const chrome = readFileSync("src/ardia-port/WindowChrome.tsx", "utf8");
  assert.equal([...dock.matchAll(/<SidebarToggle\b/g)].length, 0);
  assert.equal([...chrome.matchAll(/<SidebarToggle\b/g)].length, 1);
  assert.ok(chrome.indexOf("<SidebarToggle") > chrome.indexOf("<SidebarDock"));
  assert.match(readFileSync("src/App.css", "utf8"), /\.ardia-sidebar\.is-peeking\s*\{\s*z-index:\s*4/);
  assert.match(readFileSync("src/App.css", "utf8"), /\.ardia-sidebar-toggle\s*\{[\s\S]*?z-index:\s*6/);
});

test("Neura uses the supplied light and dark surface values and retains shell transparencies", () => {
  const { resolveInitialTheme } = theme;
  const palettes = readFileSync("src/features/theme/palettes.css", "utf8");
  assert.match(palettes, /--app-window: #E4E4E6/);
  assert.match(palettes, /--app-content: #FFFFFF/);
  assert.match(palettes, /--app-search: #D9D8DB/);
  assert.match(palettes, /--app-selected: #D3D2D5/);
  assert.match(palettes, /--shell-card-fill: rgba\(255,255,255,0\.7\)/);
  assert.match(palettes, /--app-window: #000000/);
  assert.match(palettes, /--app-content: #141414/);
  assert.match(palettes, /--app-search: #111111/);
  assert.match(palettes, /--app-selected: #1A1A1A/);
  assert.match(palettes, /--shell-card-fill: rgba\(18,18,18,0\.5\)/);
  assert.equal(material.defaultPeekFill(), "var(--app-peek)");
  for (const [themeName, tint] of [["light", "#E4E4E6"], ["dark", "#000000"], ["light", "#F2F2F2"], ["dark", "#252525"]]) {
    const [top, bottom] = material.vibrancyStops(themeName, tint);
    assert.ok(Math.max(...top.slice(0, 3)) - Math.min(...top.slice(0, 3)) <= 0.04);
    assert.ok(Math.max(...bottom.slice(0, 3)) - Math.min(...bottom.slice(0, 3)) <= 0.04);
    assert.ok(top[0] >= 0 && top[0] <= 1);
    assert.match(material.displayP3(top), /^color\(display-p3 /);
  }
  assert.doesNotMatch(readFileSync("src/ardia-port/material.ts", "utf8"), /B25B6B|178,\s*91,\s*107/i);
  assert.equal(tokens.LIGHT_GRAIN_OPACITY, 0.05);
  assert.equal(tokens.DARK_GRAIN_OPACITY, 0.006);
  assert.equal(resolveInitialTheme("dark", false), "dark");
  assert.equal(resolveInitialTheme("light", true), "light");
  assert.equal(resolveInitialTheme(null, true), "dark");
  assert.equal(resolveInitialTheme("system", false), "light");
});

test("settings search only returns the four implemented Neura sections", () => {
  const { SETTINGS_TABS, filterSettingsTabs } = navigation;
  assert.deepEqual(SETTINGS_TABS.map(({ id }) => id), ["account", "appearance", "shortcuts", "about"]);
  assert.deepEqual(filterSettingsTabs("oscuro").map(({ id }) => id), ["appearance"]);
  assert.deepEqual(filterSettingsTabs("ctrl+b").map(({ id }) => id), ["shortcuts"]);
  assert.deepEqual(filterSettingsTabs("versión").map(({ id }) => id), ["about"]);
  assert.deepEqual(filterSettingsTabs("sin coincidencia"), []);
  assert.equal(filterSettingsTabs("  ").length, 4);
});

test("Circular Reveal radius covers all window corners and clamps event origins", async () => {
  const { revealRadius, clampRevealOrigin, revealOriginAtCenter, revealOriginFromPress, circularRevealKeyframes, THEME_REVEAL_MS, THEME_REVEAL_EASING } = await vite.ssrLoadModule("/src/features/theme/themeReveal.ts");
  assert.equal(revealRadius(800, 600, { x: 0, y: 0 }), 1000);
  assert.equal(revealRadius(800, 600, { x: 400, y: 300 }), 500);
  assert.deepEqual(clampRevealOrigin({ x: -9, y: 800 }, 800, 600), { x: 0, y: 600 });
  assert.deepEqual(revealOriginFromPress({ detail: 1, clientX: 241, clientY: 109 }, { left: 220, top: 80, width: 80, height: 40 }), { x: 241, y: 109 });
  assert.deepEqual(revealOriginFromPress({ detail: 0, clientX: 0, clientY: 0 }, { left: 220, top: 80, width: 80, height: 40 }), revealOriginAtCenter({ left: 220, top: 80, width: 80, height: 40 }));
  assert.deepEqual(circularRevealKeyframes({ x: 241, y: 109 }, 1000), [
    { clipPath: "circle(0px at 241px 109px)" },
    { clipPath: "circle(1000px at 241px 109px)" },
  ]);
  assert.equal(THEME_REVEAL_MS, 520);
  assert.equal(THEME_REVEAL_EASING, "cubic-bezier(0.22, 1, 0.36, 1)");
});

test("theme startup applies stored light or dark before the app bundle renders", () => {
  const html = readFileSync("index.html", "utf8");
  assert.ok(html.indexOf("localStorage.getItem(\"neura.theme\")") < html.indexOf("/src/main.tsx"));
  assert.match(html, /dataset\.theme = initialTheme/);
});

test("reference repositories stay outside app TypeScript and Vite watch scopes", () => {
  const tsconfig = readFileSync("tsconfig.json", "utf8");
  const vite = readFileSync("vite.config.ts", "utf8");
  assert.match(tsconfig, /"exclude":\s*\["src\/referencias\/\*\*"\]/);
  assert.match(vite, /"\*\*\/src\/referencias\/\*\*"/);
});

test("settings modal owns native focus containment and modal-only input", () => {
  const modal = readFileSync("src/features/settings/components/SettingsModal.tsx", "utf8");
  assert.match(modal, /\.showModal\(\)/);
  assert.match(modal, /onCancel=/);
  assert.match(modal, /priorFocus\.current\?\.focus\(\)/);
  assert.match(modal, /onPointerMove=\{\(event\) => event\.stopPropagation\(\)\}/);
  assert.match(modal, /closeFromBackdrop/);
  const themeProvider = readFileSync("src/features/theme/ThemeProvider.tsx", "utf8");
  assert.match(themeProvider, /startViewTransition/);
  assert.match(themeProvider, /pseudoElement: "::view-transition-new\(root\)"/);
  assert.match(themeProvider, /theme-reveal-fallback/);
  assert.match(themeProvider, /themeSnapshot\(themeRef\.current, appRoot\)/);
  assert.match(themeProvider, /newOverlay\.animate\(/);
  assert.match(themeProvider, /theme-snapshot-reveal-active/);
  assert.match(themeProvider, /new ResizeObserver\(updateGeometry\)/);
  assert.match(themeProvider, /new MutationObserver\(\(\) => refreshThemeSnapshot/);
  assert.match(readFileSync("src/App.css", "utf8"), /theme-reveal-pending::view-transition-new\(root\).*circle\(0px/);
  assert.match(themeProvider, /prefers-reduced-motion: reduce/);
  const chrome = readFileSync("src/ardia-port/WindowChrome.tsx", "utf8");
  assert.match(chrome, /event\.key\.toLowerCase\(\) === "b"/);
  assert.match(chrome, /event\.key === ","/);
  assert.match(chrome, /if \(settingsOpen\) return/);
});

test("settings controls use Material Symbols Rounded and keep modal motion cancellable", () => {
  const icons = readFileSync("src/features/settings/components/SettingsIcons.tsx", "utf8");
  const buttonCss = readFileSync("src/App.css", "utf8");
  const modal = readFileSync("src/features/settings/components/SettingsModal.tsx", "utf8");
  assert.match(icons, /material-symbols\/rounded\.css/);
  for (const glyph of ["settings", "account_circle", "palette", "keyboard", "info", "search", "view_sidebar", "close"]) assert.ok(icons.includes(`"${glyph}"`));
  assert.match(icons, /fontVariationSettings/);
  assert.match(buttonCss, /\.ardia-settings-button\.is-active/);
  assert.match(modal, /cancelAnimationFrame\(openFrame\.current\)/);
  assert.match(modal, /if \(!element\.open\) return/);
  assert.match(modal, /prefers-reduced-motion: reduce/);
});

test("DOM integration keeps one content-anchored toggle and opens Peek on the first edge move", async () => {
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { pretendToBeVisual: true, url: "http://localhost" });
  const keys = ["window", "document", "navigator", "HTMLElement", "MutationObserver", "requestAnimationFrame", "cancelAnimationFrame", "matchMedia", "IS_REACT_ACT_ENVIRONMENT"];
  const previous = new Map(keys.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  Object.defineProperties(globalThis, {
    window: { configurable: true, writable: true, value: dom.window },
    document: { configurable: true, writable: true, value: dom.window.document },
    navigator: { configurable: true, writable: true, value: dom.window.navigator },
    HTMLElement: { configurable: true, writable: true, value: dom.window.HTMLElement },
    MutationObserver: { configurable: true, writable: true, value: dom.window.MutationObserver },
    requestAnimationFrame: { configurable: true, writable: true, value: dom.window.requestAnimationFrame.bind(dom.window) },
    cancelAnimationFrame: { configurable: true, writable: true, value: dom.window.cancelAnimationFrame.bind(dom.window) },
    matchMedia: { configurable: true, writable: true, value: () => ({ matches: false }) },
    IS_REACT_ACT_ENVIRONMENT: { configurable: true, writable: true, value: true },
  });
  dom.window.document.hasFocus = () => true;
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { SidebarToggle } = await vite.ssrLoadModule("/src/ardia-port/SidebarToggle.tsx");
  const { useSidebarPeek } = await vite.ssrLoadModule("/src/ardia-port/useSidebarPeek.ts");
  const { SettingsIcon } = await vite.ssrLoadModule("/src/features/settings/components/SettingsIcons.tsx");
  const { AccountTab } = await vite.ssrLoadModule("/src/features/settings/tabs/AccountTab.tsx");
  const { AboutTab } = await vite.ssrLoadModule("/src/features/settings/tabs/AboutTab.tsx");
  const rootNode = dom.window.document.getElementById("root");
  const root = createRoot(rootNode);
  let toggles = 0;
  const hiddenCard = chromeLayout(800, 600, 190, 0, 0).card;
  let latestPeek;
  let focused = true;
  const focusListeners = new Set();
  const focusApi = { isFocused: async () => focused, onFocusChanged: async (listener) => { focusListeners.add(listener); return () => focusListeners.delete(listener); } };
  const Harness = ({ enabled = true, open = false, held = false, settingsOpen = false }) => {
    latestPeek = useSidebarPeek(enabled, open, held, focusApi);
    return React.createElement("main", {
      id: "peek-window",
      onPointerMove: (event) => { if (!settingsOpen) latestPeek.pointerMove(event, 220); },
    },
    React.createElement("div", { id: "edge-strip", onPointerEnter: latestPeek.stripEnter, onPointerLeave: latestPeek.stripLeave }),
    latestPeek.live ? React.createElement("aside", { id: "peek-panel", onPointerEnter: latestPeek.clear, onPointerLeave: () => latestPeek.hide() }) : null,
    React.createElement("output", { id: "peek-state", "data-live": String(latestPeek.live), "data-leaving": String(latestPeek.leaving) }));
  };
  const rect = { x: 0, y: 0, left: 0, top: 0, right: 600, bottom: 400, width: 600, height: 400, toJSON() {} };
  try {
    await React.act(async () => root.render(React.createElement(SidebarToggle, { open: false, onToggle: () => toggles++, style: sidebarTogglePosition(hiddenCard, null) })));
    const toggle = rootNode.querySelector("button.ardia-sidebar-toggle");
    assert.ok(toggle);
    assert.equal(rootNode.querySelectorAll("button.ardia-sidebar-toggle").length, 1);
    assert.equal(toggle.style.left, "13px");
    assert.equal(toggle.style.top, "9px");
    assert.equal(toggle.getAttribute("aria-label"), "Show sidebar");
    assert.equal(toggle.querySelector("svg")?.getAttribute("viewBox"), "0 0 39 39");
    toggle.click();
    assert.equal(toggles, 1);

    const dockedCard = chromeLayout(800, 600, 190, 1, 0).card;
    await React.act(async () => root.render(React.createElement(SidebarToggle, { open: true, onToggle: () => toggles++, style: sidebarTogglePosition(dockedCard, null) })));
    assert.equal(rootNode.querySelectorAll("button.ardia-sidebar-toggle").length, 1);
    assert.equal(rootNode.querySelector("button.ardia-sidebar-toggle")?.style.left, "194px");
    const peekRect = chromeLayout(800, 600, 190, 0, 1).peek;
    await React.act(async () => root.render(React.createElement(SidebarToggle, { open: false, onToggle: () => toggles++, style: sidebarTogglePosition(hiddenCard, peekRect) })));
    assert.equal(rootNode.querySelectorAll("button.ardia-sidebar-toggle").length, 1);
    assert.equal(rootNode.querySelector("button.ardia-sidebar-toggle")?.style.left, "203px");

    await React.act(async () => root.render(React.createElement(SettingsIcon, { name: "settings", size: 18 })));
    const icon = rootNode.querySelector(".material-symbols-rounded");
    assert.equal(icon?.textContent, "settings");
    assert.equal(icon?.style.fontSize, "18px");

    await React.act(async () => root.render(React.createElement(AccountTab)));
    assert.match(rootNode.textContent, /gestión de cuenta estará disponible/);
    assert.doesNotMatch(rootNode.textContent, /Sin sesión|Discord|Google/);

    await React.act(async () => root.render(React.createElement(AboutTab)));
    assert.match(rootNode.textContent, /Neura/);
    const appVersion = JSON.parse(readFileSync("src-tauri/tauri.conf.json", "utf8")).version;
    assert.ok(rootNode.textContent.includes(`v${appVersion}`));
    assert.match(rootNode.textContent, /Made by Sebas/);
    assert.equal(rootNode.querySelectorAll("a, button").length, 0);

    await React.act(async () => root.render(React.createElement(Harness)));
    const surface = rootNode.querySelector("#peek-window");
    surface.getBoundingClientRect = () => rect;
    await React.act(async () => {
      surface.dispatchEvent(new dom.window.MouseEvent("pointermove", { bubbles: true, clientX: 1, clientY: 100 }));
    });
    assert.equal(rootNode.querySelector("#peek-state")?.getAttribute("data-live"), "true", "the first pointer entry into the left edge opens Peek");
    assert.ok(rootNode.querySelector("#peek-panel"));

    await React.act(async () => { latestPeek.reset(); focused = false; });
    await React.act(async () => {
      focusListeners.forEach((listener) => listener({ payload: false }));
      surface.dispatchEvent(new dom.window.MouseEvent("pointermove", { bubbles: true, clientX: 1, clientY: 100 }));
    });
    assert.equal(rootNode.querySelector("#peek-state")?.getAttribute("data-live"), "false", "an edge entry while unfocused waits instead of disappearing");
    await React.act(async () => {
      focused = true;
      focusListeners.forEach((listener) => listener({ payload: true }));
    });
    assert.equal(rootNode.querySelector("#peek-state")?.getAttribute("data-live"), "true", "the waiting Peek opens when the app regains focus");
  } finally {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
