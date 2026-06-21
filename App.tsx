import { LegendList, type LegendListRef } from '@legendapp/list/react-native';
import { useRef, useState } from 'react';
import { Dimensions, I18nManager, Pressable, StyleSheet, Text, View } from 'react-native';

/**
 * Repro: horizontal RTL LegendList with `bounces={true}`. Scroll to the LAST
 * item, then keep scrolling past it — the list WRAPS to the start and shows
 * item 1, then 2, then 3 (often blank), instead of clamping at the last item.
 *
 * HOW TO RECORD (real-finger gesture required — adb input swipe clamps and won't
 * overshoot the bounce region):
 *   1. Tap "Jump to 603" (runtime scrollToIndex — lands correctly, unlike the
 *      initial-scroll mirror bug; that's a different issue / branch `main`).
 *   2. Swipe to advance to item 604 (the last).
 *   3. Keep swiping in the same direction PAST 604 — watch it wrap to 1 → 2 → 3.
 *
 * Native LTR app + `rtl` prop (the common case; native RTL renders blank — that's
 * a separate issue, branch `case/native-rtl-blank`).
 *
 * Suspected root cause: in `onScroll`, `toLogicalHorizontalOffset` (RTL inverted/
 * negative mode) converts the bounce-past-the-end native offset via
 * `clampHorizontalOffset(-rawOffset)` / `maxOffset - rawOffset`, collapsing the
 * over-region to a small logical offset = the START → items 1,2,3. See README.md.
 */
I18nManager.allowRTL(false);
I18nManager.forceRTL(false);

const RECYCLE = true; // flip to false to compare; user observed "blank" pages on wrap
const TOTAL = 604;
const { width: W, height: H } = Dimensions.get('window');
const DATA = Array.from({ length: TOTAL }, (_, i) => i + 1);
const hue = (item: number) => `hsl(${(item * 53) % 360}, 70%, 35%)`;

export default function App() {
  const ref = useRef<LegendListRef>(null);
  const [journey, setJourney] = useState<number[]>([]);

  return (
    <View style={styles.fill}>
      <LegendList
        ref={ref}
        style={styles.fill}
        data={DATA}
        horizontal
        rtl
        pagingEnabled
        bounces={true}
        recycleItems={RECYCLE}
        initialScrollIndex={0}
        drawDistance={W}
        getFixedItemSize={() => W}
        estimatedListSize={{ width: W, height: H }}
        keyExtractor={item => String(item)}
        onViewableItemsChanged={({ viewableItems }) => {
          const item = viewableItems[0]?.item;
          if (item != null) {
            setJourney(prev =>
              (prev[prev.length - 1] === item ? prev : [...prev, item]).slice(-16),
            );
          }
        }}
        renderItem={({ item }) => (
          <View style={[styles.page, { backgroundColor: hue(item) }]}>
            <Text style={styles.big}>{item}</Text>
          </View>
        )}
      />
      <Pressable
        style={styles.btn}
        onPress={() => ref.current?.scrollToIndex({ index: 602, animated: false })}
      >
        <Text style={styles.btnText}>Jump to 603</Text>
      </Pressable>
      <View style={styles.overlay} pointerEvents="none">
        <Text style={styles.line}>{`rtl=true  bounces=true  recycleItems=${String(RECYCLE)}  count=${TOTAL}`}</Text>
        <Text style={styles.line}>{`journey: ${journey.join(' → ') || '…'}`}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { width: W, height: H, alignItems: 'center', justifyContent: 'center' },
  big: { color: '#fff', fontSize: 200, fontWeight: '900' },
  btn: {
    position: 'absolute',
    top: 60,
    alignSelf: 'center',
    backgroundColor: '#2563eb',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 10,
  },
  btnText: { color: '#fff', fontSize: 20, fontWeight: '800' },
  overlay: {
    position: 'absolute',
    bottom: 40,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(0,0,0,0.78)',
    padding: 12,
    borderRadius: 8,
  },
  line: { color: '#e2e8f0', fontSize: 15, marginVertical: 1, textAlign: 'left' },
});
