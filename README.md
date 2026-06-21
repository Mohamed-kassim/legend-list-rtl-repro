# Legend List — horizontal RTL `initialScrollIndex` lands on the mirror index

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

| Branch | Bug | Issue |
| --- | --- | --- |
| `main` (this) | `initialScrollIndex` near end settles on the RTL **mirror** index (native LTR + `rtl` prop) | [#476](https://github.com/LegendApp/legend-list/issues/476) |
| [`case/native-rtl-blank`](https://github.com/Mohamed-kassim/legend-list-rtl-repro/tree/case/native-rtl-blank) | horizontal list renders **blank** in a native-RTL app (`I18nManager.isRTL`) | [#477](https://github.com/LegendApp/legend-list/issues/477) |

## Environment

| | |
| --- | --- |
| `@legendapp/list` | `3.0.6` |
| react-native | `0.85.3` |
| react | `19.2.3` |
| expo | SDK 56 |
| platform | Android (emulator, Pixel) |

## Steps to reproduce

```bash
npm install
npx expo run:android        # debug dev build
```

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

Convert the offset in the fallback path (and skip the unconverted RTL
`initialContentOffset` seed), mirroring what `doScrollTo` already does:

```diff
 function scrollToFallbackOffset(ctx, offset) {
-  ctx.state.refScroller.current?.scrollTo({
+  const state = ctx.state;
+  const isHorizontal = !!state.props.horizontal;
+  const x = isHorizontal ? toNativeHorizontalOffset(state, offset, getContentSize(ctx)) : 0;
+  state.refScroller.current?.scrollTo({
     animated: false,
-    x: ctx.state.props.horizontal ? offset : 0,
-    y: ctx.state.props.horizontal ? 0 : offset,
+    x,
+    y: isHorizontal ? 0 : offset,
   });
 }
```

```diff
   // initialContentOffset memo
-  return usesBootstrapInitialScroll && initialScrollSession?.kind === "bootstrap" && Platform.OS === "web" ? undefined : resolvedOffset;
+  return (usesBootstrapInitialScroll && initialScrollSession?.kind === "bootstrap" && Platform.OS === "web") || isHorizontalRTLProps({ horizontal, rtl }) ? undefined : resolvedOffset;
```

With this patch the same repro settles on the requested item **595** (verified — see
below); `rtl={false}` and `recycleItems={false}` are unaffected.

| Patched |
| --- |
| ![fixed](fixed.png) |

The full patch is in [`legend-list-3.0.6-rtl-fix.patch`](legend-list-3.0.6-rtl-fix.patch).
