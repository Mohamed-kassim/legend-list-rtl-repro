# Legend List v4 — an RTL list goes blank when items are added at the end

Branch `case/v4-data-change-rtl`, `@legendapp/list@4.0.0-next.10`, Android (Galaxy A16, Android 17), RN 0.85.3, Expo SDK 56.

A horizontal, paged, `rtl` list of 604 full-width items, opened on item 312. The buttons grow the data to 610 items (appended at the end), which in our app happens when the reader switches between two print layouts of the Quran (604 and 610 pages).

- **604 → 610, same item**: grow the data, stay on item 312.
- **604 → 610 + move**: grow the data and `scrollToIndex` item 306 in the same update. In our app the same verse sits on another page number in the new layout.

| Start: item 312 | Grow, same item: blank | Grow + move: blank | Same steps with `rtl={false}` |
| --- | --- | --- | --- |
| <img src="v4-data-start.png" width="200"> | <img src="v4-data-grow-blank.png" width="200"> | <img src="v4-data-grow-move-blank.png" width="200"> | <img src="v4-data-grow-ltr-ok.png" width="200"> |

## What happens (RTL only)

- **Grow, same item:** the page goes blank, and `onViewableItemsChanged` reports **306**, 6 items off: the number of items added. One swipe recovers (to 313).
- **Grow + move:** the page goes blank, and viewability reports 306, then **300**: the target shifted by the same 6.
- **With `rtl={false}`** the list stays on item 312.

In RTL, items added at the end go on the left, so the content grows on the side the native offset is measured from. The list keeps its logical position, but the native offset isn't moved by the added width, so the viewport ends up where the rendered items aren't.

**Expected:** appending items to an RTL list keeps the visible item in place, as it does in LTR, and a `scrollToIndex` in the same update lands on its target.

## Steps

```bash
npm install
npx expo run:android
```

Press a grow button, read the overlay, then swipe once. **Reset** goes back to 604 items on item 312.

Note: the first page is blank on mount on v4 unless the app scrolls once more one frame after `onLoad` (#476). This app does that, so only the data change is tested.
