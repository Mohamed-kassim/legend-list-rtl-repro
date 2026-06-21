import { LegendList } from '@legendapp/list/react-native';
import { useRef, useState } from 'react';
import { Dimensions, I18nManager, StyleSheet, Text, View } from 'react-native';

/**
 * Repro: in an app whose native layout direction is RTL (I18nManager.isRTL),
 * a horizontal LegendList renders a COMPLETELY BLANK page — no items paint —
 * even though onViewableItemsChanged keeps firing with item indices.
 *
 * We force native RTL below (like an Arabic/Urdu locale). Note: forceRTL needs
 * an app restart to take effect, so the FIRST launch is still LTR; relaunch once
 * and you'll see `nativeRTL=true` in the overlay and a blank page.
 *
 * Toggle to confirm:
 *   FORCE_NATIVE_RTL = false → items render normally (blank is native-RTL only)
 *
 * It blanks in every other config too: rtl prop true OR false, recycleItems true
 * OR false, and even at initialScrollIndex=0 (no scroll at all). The list still
 * reports a "viewable" item via onViewableItemsChanged — the items are simply
 * positioned offscreen.
 *
 * Suspected root cause: commit d06138c ("change transform to position") switched
 * horizontal item positioning from `transform: [{ translateX: position }]`
 * (direction-agnostic) to `{ left: position }` (resolved against the mirrored RTL
 * coordinate system) in PositionView.native.tsx — the same commit pinned by the
 * iOS-only issue #458. See README.md.
 */
const FORCE_NATIVE_RTL = true;
I18nManager.allowRTL(FORCE_NATIVE_RTL);
I18nManager.forceRTL(FORCE_NATIVE_RTL);

const TOTAL = 604;
const { width: W, height: H } = Dimensions.get('window');
const DATA = Array.from({ length: TOTAL }, (_, i) => i + 1);
const hue = (item: number) => `hsl(${(item * 53) % 360}, 70%, 35%)`;

export default function App() {
  const [journey, setJourney] = useState<number[]>([]);

  return (
    <View style={styles.fill}>
      <LegendList
        style={styles.fill}
        data={DATA}
        horizontal
        rtl
        pagingEnabled
        bounces={false}
        recycleItems={false}
        initialScrollIndex={0}
        drawDistance={W}
        getFixedItemSize={() => W}
        estimatedListSize={{ width: W, height: H }}
        keyExtractor={item => String(item)}
        onViewableItemsChanged={({ viewableItems }) => {
          const item = viewableItems[0]?.item;
          if (item != null) {
            setJourney(prev =>
              (prev[prev.length - 1] === item ? prev : [...prev, item]).slice(-10),
            );
          }
        }}
        renderItem={({ item }) => (
          <View style={[styles.page, { backgroundColor: hue(item) }]}>
            <Text style={styles.big}>{item}</Text>
          </View>
        )}
      />
      <View style={styles.overlay} pointerEvents="none">
        <Text style={styles.line}>{`nativeRTL=${String(I18nManager.isRTL)}  (relaunch once if false)`}</Text>
        <Text style={styles.line}>{`onViewable fires: ${journey.join(' → ') || '…'}`}</Text>
        <Text style={[styles.line, styles.verdict]}>
          {I18nManager.isRTL
            ? 'BUG — page is blank above (items positioned offscreen)'
            : 'native LTR — relaunch to apply forceRTL'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { width: W, height: H, alignItems: 'center', justifyContent: 'center' },
  big: { color: '#fff', fontSize: 160, fontWeight: '900' },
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
  verdict: { fontWeight: '800', marginTop: 6, fontSize: 17 },
});
