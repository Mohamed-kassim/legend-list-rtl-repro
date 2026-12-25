# Legend List v4 — iOS: bouncing past the last item of an RTL list goes blank

Branch `case/v4-bounce-ios`, `@legendapp/list@4.0.0-next.10`, iOS (iPhone 17 simulator, iOS 26.5), RN 0.85.3, Expo SDK 56.

A horizontal, paged, `rtl` list of 604 full-width items with `bounces` on (the iOS default), opened on the last item, 604. Swipe past it twice.

| Opened on item 604 | After bouncing past the end | Same with `bounces={false}` |
| --- | --- | --- |
| <img src="v4-bounce-start.png" width="200"> | <img src="v4-bounce-blank.png" width="200"> | <img src="v4-bounce-false-ok.png" width="200"> |

## What happens

- The page goes **blank**, and `onViewableItemsChanged` reports **604 → 1**: the bounce region past the end is read as the start of the list.
- With `bounces={false}` the list stays on item 604.
- Android has no bounce, so this is iOS only. The same wrap happened on 3.x.

In RTL the native offset past the end is negative, and it seems to get converted as a mirrored offset near 0, which is item 1.

**Expected:** the list bounces back to item 604, as an LTR list does.

## Our workaround

`bounces={false}` on our reader. It works, but the reader loses the native edge bounce on iOS.

## Steps

```bash
npm install
npx expo run:ios
```

Swipe twice in the "next" direction (finger left to right in RTL). **Jump to 604** goes back to the last item.
