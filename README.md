# Legend List — horizontal `initialScrollIndex` on mount (v4: blank page; 3.x: RTL mirror index)

## Status on v4 (`@legendapp/list@4.0.0-next.10`)

Retested on 25 Dec 2026, on a Galaxy A16 (Android 17), with this exact app. The mirror is gone, but the initial scroll still doesn't reach the native scroll view:

- `onViewableItemsChanged` reports the requested item **595**, but **nothing paints**. The page stays blank for 20 s and more.
- The first swipe jumps to item **604**, so the native offset never moved to 595.
- It's blank with `rtl={false}` too, and with `recycleItems={false}`. **On v4 this isn't RTL-specific.**
- `initialScrollIndex={0}` (branch `case/rtl-initial-index-0-blank`) is blank too.
- The native-RTL blank (branch `case/native-rtl-blank`, #477) is **fixed** on v4.

| v4, `rtl` | v4, `rtl={false}` | v4, after one swipe |
| --- | --- | --- |
| <img src="v4-rtl-blank.png" width="220"> | <img src="v4-ltr-blank.png" width="220"> | <img src="v4-swipe-604.png" width="220"> |

The rest of this README describes the original 3.x bug.

## Original report (3.0.6 to 3.1.2)

A horizontal **RTL** `LegendList` opened with an `initialScrollIndex` near the end
**settles on the RTL *mirror* index** instead of the requested one.

- Requested: `initialScrollIndex={594}` → item **595** (of 604)
- Actual: the list briefly reports item 595, then settles on item **10** — the RTL
  mirror, `TOTAL - 1 - 594 = index 9`.

| Reproduced (`@legendapp/list@3.0.6`) |
| --- |
| ![bug](bug.png) |

```
journey: 595 → 10
BUG — settled on RTL mirror item 10
```

## RTL cases in this repo

| Branch | Bug | Issue | On 4.0.0-next.10 |
| --- | --- | --- | --- |
| `main` (this) | `initialScrollIndex` near end settles on the RTL **mirror** index (native LTR + `rtl` prop) | [#476](https://github.com/LegendApp/legend-list/issues/476) | Still broken: blank page, first swipe jumps to 604, also with `rtl={false}` |
| [`case/native-rtl-blank`](https://github.com/Mohamed-kassim/legend-list-rtl-repro/tree/case/native-rtl-blank) | horizontal list renders **blank** in a native-RTL app (`I18nManager.isRTL`) | [#477](https://github.com/LegendApp/legend-list/issues/477) | Fixed |
| [`case/rtl-initial-index-0-blank`](https://github.com/Mohamed-kassim/legend-list-rtl-repro/tree/case/rtl-initial-index-0-blank) | `initialScrollIndex={0}` renders **blank** on mount (RTL origin short-circuit; low-index counterpart of `main`) | [#476](https://github.com/LegendApp/legend-list/issues/476) · [#478](https://github.com/LegendApp/legend-list/pull/478) | Still blank |

## Environment

| | |
| --- | --- |
| `@legendapp/list` | `4.0.0-next.10` (this branch). The original report used `3.1.2` and `3.0.6` |
| react-native | `0.85.3` |
| react | `19.2.3` |
| expo | SDK 56 |
| platform | Android (emulator, Pixel) |

## Steps to reproduce

```bash
npm install
npx expo run:android        # debug dev build
```

This branch now installs `4.0.0-next.10`. To see the original 3.x mirror, run `npm install @legendapp/list@3.1.2` first.

The app renders a horizontal, **`rtl`**, paged `LegendList` of 604 fixed-width pages
(items `1..604`) and opens at `initialScrollIndex={594}` (item 595). An overlay shows
the `onViewableItemsChanged` journey and the page it settles on.

**Observed:** it settles on item **10** (the RTL mirror). Deterministic — **5/5 cold
starts**.

**Expected:** it settles on item **595** (the requested index).

## Minimal config that triggers it

```tsx
<LegendList
  data={DATA}                     // 604 items
  horizontal
  rtl                             // ← required: bug is RTL-specific
  pagingEnabled
  bounces={false}
  recycleItems                    // ← reliably makes the watchdog win the race
  initialScrollIndex={594}        // ← large jump toward the end amplifies it
  getFixedItemSize={() => WIDTH}
  estimatedListSize={{ width: WIDTH, height: HEIGHT }}
  renderItem={...}
/>
```

## Isolation (each independently avoids the bug)

| change | settles on |
| --- | --- |
| *(as above)* | **10 — mirror** ✗ |
| `rtl={false}` | 595 ✓ — confirms it is **RTL-specific** |
| `recycleItems={false}` | 595 ✓ — confirms the **initial-scroll race** is the trigger |
| small `initialScrollIndex` | 595 ✓ — small jumps settle before the watchdog fires |

`rtl={false}` and `recycleItems={false}` are in `App.tsx` as one-line toggles
(`RTL`, `RECYCLE`).

## Root cause

Legend List keeps **logical (LTR) scroll offsets** internally and converts them to the
**native RTL coordinate** only at the native boundary (`toNativeHorizontalOffset`,
`inverted` mode: `nativeX = maxOffset − logicalX`).

The normal initial-scroll dispatch (`doScrollTo`) applies that conversion correctly.
But the initial-scroll **watchdog / retry** path does not:

```js
// src/core/...  — scrollToFallbackOffset (3.0.6)
function scrollToFallbackOffset(ctx, offset) {
  ctx.state.refScroller.current?.scrollTo({
    animated: false,
    x: ctx.state.props.horizontal ? offset : 0,   // ← logical offset, UNCONVERTED
    y: ctx.state.props.horizontal ? 0 : offset,
  });
}
```

When the watchdog wins the race against the bootstrap scroll's native `onScroll`
round-trip (more likely on a large jump, a slow device, or with `recycleItems`), it
dispatches the **unconverted logical offset** as a native `scrollTo`. In RTL that
logical offset maps to the mirror position, so the list lands on the mirror index.

A second, related spot: the `initialContentOffset` seed used for the very first native
`contentOffset` is also taken unconverted for RTL.

## Fix

Source fix submitted upstream as **[PR #478](https://github.com/LegendApp/legend-list/pull/478)**: convert the offset in the watchdog fallback (`scrollToFallbackOffset`), and skip the unconverted RTL `initialContentOffset` seed for **bootstrap** initial scrolls so the converting dispatch positions the list. (The `src/utils/rtl.ts`, `checkFinishedScroll.ts` and `PositionView.native.tsx` files are unchanged from 3.0.6 through 3.1.2, so the same fix applies to the latest version.)

With the fix the same repro settles on the requested item **595** instead of the mirror; `rtl={false}` and `recycleItems={false}` are unaffected.

| Before (bug) | After (fixed) |
| --- | --- |
| ![bug](bug.png) | ![fixed](fixed.png) |

To try the fix locally without building from source, apply the compiled patch to your installed package (verified against `3.1.2`):

```bash
git apply legend-list-3.1.2-rtl-fix.patch   # patches node_modules/@legendapp/list/react-native.{js,mjs}
```

See [`legend-list-3.1.2-rtl-fix.patch`](legend-list-3.1.2-rtl-fix.patch).
