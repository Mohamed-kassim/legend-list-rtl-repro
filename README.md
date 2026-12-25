# Legend List — horizontal list renders blank in a native-RTL app (Android)

## Status on v4 (`@legendapp/list@4.0.0-next.10`): fixed

Retested on 25 Dec 2026, on a Galaxy A16 (Android 17), with this app and `I18nManager.forceRTL(true)`. Item 1 renders, and paging goes 1 → 2 → 3 → 2. v4 rewrote horizontal RTL, so the `direction: "ltr"` fix (#483) is no longer needed. [#477](https://github.com/LegendApp/legend-list/issues/477) is closed.

| v4, native RTL, cold start | v4, after two swipes |
| --- | --- |
| <img src="v4-native-rtl-fixed.png" width="220"> | <img src="v4-native-rtl-page3.png" width="220"> |

This branch now installs `4.0.0-next.10`. To see the original blank, run `npm install @legendapp/list@3.1.2` first.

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

## Investigation / root cause (still open)

A `scrollToIndex` sweep shows `onViewableItemsChanged` correctly tracks every index
(1, 151, 301, 451, 604) while the page paints **nothing** — items are mounted but
positioned/painted offscreen.

Commit [`d06138c`](https://github.com/LegendApp/legend-list/commit/d06138c)
(horizontal positioning `transform: translateX` → `left`) was an early suspect, but
**reverting it back to `transform` did not fix the blank** (verified here). So item
positioning is not the cause, and this does **not** appear to be the same issue as
#458.

The remaining suspect is the native-RTL **scroll convention**: the library's RTL
handling (`toNativeHorizontalOffset` / `toLogicalHorizontalOffset` +
`horizontalRTLScrollType` detection) appears built for a native-LTR `ScrollView`
*emulating* RTL via the `rtl` prop. In a genuinely native-RTL `ScrollView`
(`I18nManager.isRTL`), the native scroll origin/direction differ from what the
library assumes, so the visible window and the (correctly mounted) items desync →
blank. No verified fix yet.

Real-world impact: in the Tarteel Quran app, switching the UI to Arabic (native RTL)
makes the entire Mushaf reader (a horizontal `LegendList`) render blank at every page.
