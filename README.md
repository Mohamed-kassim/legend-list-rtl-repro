# Legend List — horizontal RTL `initialScrollIndex={0}` renders blank

## Status on v4 (`@legendapp/list@4.0.0-next.10`)

Retested on 25 Dec 2026, on a Galaxy A16 (Android 17): **still blank** on a cold mount. `onViewableItemsChanged` reports item 1, but nothing paints. On v4 the same blank also happens near the end and without `rtl`. See [`main`](https://github.com/Mohamed-kassim/legend-list-rtl-repro/tree/main) and [#476](https://github.com/LegendApp/legend-list/issues/476).

<img src="v4-index0-blank.png" width="220">

This branch now installs `4.0.0-next.10`. To see the original 3.x behaviour, run `npm install @legendapp/list@3.1.2` first.

A horizontal **RTL** `LegendList` opened with **`initialScrollIndex={0}`** (the
first item) renders a **blank** page on cold mount. The first swipe then jumps to
the mirror/end of the list.

- Requested: `initialScrollIndex={0}` → item **1** (of 604)
- Actual: **blank** screen. `onViewableItemsChanged` still reports item 1, so an
  onViewable-only check reads "OK" — but nothing is painted. First swipe →
  reconciles to the end (~item 604).

> This is the **low-index counterpart** of the [`main`](https://github.com/Mohamed-kassim/legend-list-rtl-repro/tree/main)
> near-the-end **mirror** case: same subsystem (horizontal-RTL initial scroll is
> kept in logical, not native, coordinates); only **logical offset 0** hits an
> extra origin short-circuit.

## Environment

| | |
| --- | --- |
| `@legendapp/list` | `3.1.2` (bug function is unchanged 3.0.6 → 3.3.2) |
| react-native | `0.85.3` |
| react | `19.2.3` |
| expo | SDK 56 |
| platform | Android (emulator, Pixel) |

## Steps to reproduce

```bash
npm install
npx expo run:android        # debug dev build
```

The app renders a horizontal, **`rtl`**, paged `LegendList` of 604 fixed-width
pages (items `1..604`) at `initialScrollIndex={0}`, on a grey background.

**Observed:** the screen is **blank** (only the overlay on grey) — no colored
page. The overlay's `onViewable` journey/settled still shows item **1**.

**Expected:** item **1** fills the screen.

Native container direction is left LTR (default) so this isolates the origin
short-circuit — it is **not** the native-RTL double-flip of
[`case/native-rtl-blank`](https://github.com/Mohamed-kassim/legend-list-rtl-repro/tree/case/native-rtl-blank).

## Minimal config that triggers it

```tsx
<LegendList
  data={DATA}                     // 604 items
  horizontal
  rtl                             // ← required: bug is RTL-specific
  pagingEnabled
  recycleItems
  initialScrollIndex={0}          // ← only logical offset 0 hits the short-circuit
  getFixedItemSize={() => WIDTH}
  estimatedListSize={{ width: WIDTH, height: HEIGHT }}
  renderItem={...}
/>
```

## Isolation (each independently avoids the blank)

| change | result |
| --- | --- |
| *(as above)* | **blank** ✗ |
| `rtl={false}` | renders item 1 ✓ — confirms it is **RTL-specific** |
| `initialScrollIndex={1}` (or any `> 0`) | renders ✓ — only logical **0** hits the origin short-circuit |

`RTL` and `INITIAL` are one-line toggles at the top of `App.tsx`.

## Root cause

Legend List keeps **logical (LTR) scroll offsets** and converts to the **native
RTL coordinate** only at the native boundary (`toNativeHorizontalOffset`,
`inverted` mode: `nativeX = maxOffset − logicalX`).

`startBootstrapInitialScrollOnMount` takes a shortcut when the logical target
offset is `0`:

```ts
// src/core/bootstrapInitialScroll.ts
const shouldFinishAtOrigin =
  offset === 0 && !initialScrollAtEnd &&
  (/* … target.index === 0 … */);
if (shouldFinishAtOrigin) {
  clearBootstrapInitialScrollSession(state);
  finishInitialScroll(ctx, { resolvedOffset: offset }); // ← no native scrollTo dispatched
}
```

For horizontal RTL, logical `0` is **not** the native origin — the native
ScrollView rests at the opposite (`maxOffset`) edge. Finishing "at origin"
without dispatching leaves the viewport at native `0` (the end side), where
item 1's cells are rendered off-screen → **blank**. `finishInitialScroll` also
sets `didFinishInitialScroll`, disabling later correction.

## Fix

Source fix submitted upstream in **[PR #478](https://github.com/LegendApp/legend-list/pull/478)**
(alongside the near-the-end mirror fix): skip `shouldFinishAtOrigin` for
horizontal RTL so index-0 flows through the normal bootstrap dispatch (which
converts to native coordinates). Depends on the same PR's `scrollToFallbackOffset`
conversion so the dispatch/retry lands correctly.

```ts
const shouldFinishAtOrigin =
  offset === 0 && !initialScrollAtEnd &&
  !isHorizontalRTL(state) &&     // ← added
  (/* … */);
```

With the fix, `initialScrollIndex={0}` renders item **1** on cold mount;
`rtl={false}` and non-zero indices are unaffected.
