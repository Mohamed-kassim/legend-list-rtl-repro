# Legend List — horizontal list renders blank in a native-RTL app (Android)

> Branch `case/native-rtl-blank`. (The default `main` branch reproduces a
> *different* RTL bug — the `initialScrollIndex` mirror landing, see issue #476.)

In an app whose **native layout direction is RTL** (`I18nManager.isRTL === true`,
i.e. an Arabic/Urdu locale), a horizontal `LegendList` renders a **completely
blank page** — no items paint — even though `onViewableItemsChanged` keeps firing
with item indices. The items are positioned offscreen.

| `@legendapp/list@3.0.6`, native RTL |
| --- |
| ![blank](blank-rtl.png) |

## Environment

| | |
| --- | --- |
| `@legendapp/list` | `3.0.6` |
| react-native | `0.85.3` |
| react | `19.2.3` |
| expo | SDK 56 |
| platform | **Android** (emulator) |

## Steps to reproduce

```bash
npm install
npx expo run:android
```

`App.tsx` calls `I18nManager.forceRTL(true)`. Because `forceRTL` needs a restart
to apply, the **first** launch is still LTR — **relaunch once** and the overlay
shows `nativeRTL=true` and the page is blank.

**Observed:** blank page; `onViewableItemsChanged` still fires (items exist but are
positioned offscreen). Deterministic — blank on every cold start.

**Expected:** the list renders its items (as it does in native LTR).

## Isolation

| change | result |
| --- | --- |
| *(as shipped — native RTL)* | **blank** |
| `FORCE_NATIVE_RTL = false` (native LTR) | renders normally |

Blanks regardless of `rtl` prop (true/false), `recycleItems` (true/false), and even
at `initialScrollIndex=0` (no scroll). So it's not the `rtl` prop and not the
initial-scroll race — it's native RTL itself.

## Suspected root cause

Commit [`d06138c`](https://github.com/LegendApp/legend-list/commit/d06138c)
("change transform to position") switched horizontal item positioning in
`PositionView.native.tsx`:

```diff
- horizontal ? { transform: [{ translateX: position }] } : { transform: [{ translateY: position }] }
+ horizontal ? { left: position } : { top: position }
```

`transform: translateX` is direction-agnostic; `left` is resolved against the
container's coordinate system, which is **mirrored** when the native layout is RTL,
so items land offscreen → blank.

This is the **same commit** pinned by **#458** ("iOS regression: horizontal rails
render from end side"). This report is likely the **same root cause on a different
platform/symptom**: #458 is iOS / renders-from-end / says *"Android: appears OK"*;
this is **Android / fully blank / native-RTL**. Filed separately and cross-linked
rather than merged, since the platform and symptom differ.

A real-world impact: in the Tarteel Quran app, switching the UI to Arabic (native
RTL) makes the entire Mushaf reader (a horizontal `LegendList`) render blank.
