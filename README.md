# Legend List v4 — a paged list loses its item when the list width changes

Branch `case/v4-width-change`, `@legendapp/list@4.0.0-next.10`, Android (Galaxy A16, Android 17), RN 0.85.3, Expo SDK 56.

Width changes are everyday events for a paged reader: folding or unfolding a foldable, resizing a split-view window, rotating the phone. This app shows a horizontal, paged, `rtl` list of 604 full-width pages (`getFixedItemSize` returns the current width) and opens on item 300.

- **Resize** toggles the list's container between 100% and 60% of the screen. That's the same width change a fold or split view makes, on any phone.
- **Rapid ×8** toggles it eight times, 350 ms apart.

## What happens

| Start: item 300 | After Resize (60%) | After Rapid ×8 |
| --- | --- | --- |
| <img src="v4-width-start.png" width="220"> | <img src="v4-width-narrow.png" width="220"> | <img src="v4-width-rapid.png" width="220"> |

1. **The list keeps its pixel offset, not its item.** After narrowing, `getState().scroll` is still 114,816 (item 300 × 384 px). At 230 px per page that's item 500, plus 46 px. The screen shows item 500 with half of the next page beside it, and `onViewableItemsChanged` reports 500, then 603, then 500.
2. **While widths change quickly, viewability reports items that were never meant to be on screen**: 300 → 57 → 500 → 603 → 500 → 299 → 57 → 300. An app that saves the visible page (a reader's "last read page") follows these reports, so the saved page jumps.

**Expected:** after any width change the list stays on the same item, aligned to the viewport. That's what `maintainVisibleContentPosition` does for vertical size changes, but it doesn't cover a horizontal list whose item size is the viewport width.

## Our workaround today

In our app (a Quran reader with exactly this list):
- On every width change we call `clearCaches()`, wait a frame, then `scrollToIndex` to the saved page, twice. A single pass left the page blank or one page off on Android.
- We ignore `onViewableItemsChanged` until those scrolls settle, and while `getState().scrollLength` differs from the new width.

It works, but you still see glitches: a misaligned frame or two, a blank page while the second pass runs, and on iOS page 1 can flash after a rotation.

## Steps

```bash
npm install
npx expo run:android
```

Press **Resize**, then **Rapid ×8**, and read the overlay.

Note: the first page is blank on mount on v4 unless the app scrolls once more one frame after `onLoad` (#476). This app does that, so only the width change is tested.
