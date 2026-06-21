# Legend List — RTL list wraps to the start when scrolling past the last item (`bounces`)

> Branch `case/overscroll-wrap`. (Other RTL bugs: `main` = `initialScrollIndex` mirror
> (#476); `case/native-rtl-blank` = blank in a native-RTL app (#477).)

A horizontal **RTL** `LegendList` with **`bounces={true}`**: scroll to the **last**
item, then keep scrolling past it — instead of clamping at the last item, the list
**wraps to the start** and shows item 1, then 2, then 3 (often blank).

## Environment

| | |
| --- | --- |
| `@legendapp/list` | `3.0.6` |
| react-native | `0.85.3` |
| react | `19.2.3` |
| expo | SDK 56 |
| platform | Android |

## Steps to reproduce

```bash
npm install
npx expo run:android
```

A real-finger gesture is required — `adb input swipe` clamps at the boundary and
won't overshoot the bounce region, so this must be reproduced by hand:

1. Tap **"Jump to 603"** (runtime `scrollToIndex` — lands correctly).
2. Swipe to advance to item **604** (the last item).
3. Keep swiping in the **same direction past 604** — the list wraps to **1 → 2 → 3**
   (often blank), shown in the `journey:` overlay.

**Observed:** scrolling past the last item wraps to the start (1, 2, 3), blank.
**Expected:** scrolling past the last item clamps/bounces back to the last item.

Native LTR app + `rtl` prop (the common case). `recycleItems` defaults to `true`
(the wrapped pages appear blank); flip `RECYCLE` in `App.tsx` to compare.

## Suspected root cause

In `onScroll`, the native offset is converted to a logical offset by
`toLogicalHorizontalOffset`. In RTL `inverted`/`negative` mode, when `bounces={true}`
lets the native offset go past the content end (`rawOffset` negative, or beyond
`maxOffset`), the conversion:

```js
// rawOffset < 0  → clampHorizontalOffset(-rawOffset, maxOffset)
// inverted mode  → clampHorizontalOffset(maxOffset - rawOffset, maxOffset)
function clampHorizontalOffset(offset, maxOffset) {
  return Math.max(0, Math.min(maxOffset, offset)); // collapses the over-region toward 0
}
```

collapses the over-scroll region to a **small logical offset ≈ 0 = the start of the
list**, so `calculateItemsInView` renders from index 0 (items 1, 2, 3). It should
clamp to the **end** (`maxOffset`) instead.

This is a **distinct code path** from the `initialScrollIndex` mirror bug (#476,
which is `scrollToFallbackOffset` / `initialContentOffset`) — the patch for #476 does
not touch this `onScroll` path.

Real-world impact: in the Tarteel Quran app this was worked around with
`bounces={false}` (clamps scrolling to real content bounds).
