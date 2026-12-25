import { LegendList } from '@legendapp/list/react-native';
import { useRef, useState } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';

/**
 * Status on @legendapp/list 4.0.0-next.10 (Android, Galaxy A16): still blank on
 * a cold mount. See the main branch: on v4 the same blank happens near the end
 * and with rtl={false}.
 *
 * Repro: a horizontal RTL LegendList opened with `initialScrollIndex={0}`
 * (the first item) renders BLANK on cold mount.
 *
 * `startBootstrapInitialScrollOnMount` short-circuits when the *logical* target
 * offset is 0 (`shouldFinishAtOrigin` → "finish at origin without scrolling").
 * For horizontal RTL the native origin is the OPPOSITE edge, so the ScrollView
 * is left at native 0 (the far / end side) while the virtualized window renders
 * item 1's cells off-screen → the screen is blank. `didFinishInitialScroll` is
 * set, so later correction is disabled too.
 *
 * `onViewableItemsChanged` still reports item 1 (the logical seed), so the
 * journey/verdict below reads "1" even though NOTHING is painted — trust the
 * SCREEN, not onViewable. The first swipe emits a real scroll and the position
 * reconciles to the mirror end (~item 604), matching the near-end mirror case
 * on `main`.
 *
 * This is the low-index counterpart of the `main` (near-the-end mirror) case:
 * same subsystem (horizontal-RTL initial scroll positions in logical, not
 * native, coordinates); only logical offset 0 hits the origin short-circuit.
 *
 * Toggle to confirm the cause (each independently avoids the blank):
 *   RTL     = false  → renders item 1  (bug is RTL-specific)
 *   INITIAL > 0      → renders          (only logical-0 hits the short-circuit)
 */
const RTL = true;
const RECYCLE = true;
const INITIAL = 0; // initialScrollIndex 0 → requested item 1

const { width: W, height: H } = Dimensions.get('window');
const TOTAL = 604;
const DATA = Array.from({ length: TOTAL }, (_, i) => i + 1); // items 1..604
const hue = (item: number) => `hsl(${(item * 53) % 360}, 70%, 35%)`;

// Stable identity: v4 warns when keyExtractor changes without a data change.
const keyOf = (item: number) => String(item);

export default function App() {
  const [journey, setJourney] = useState<number[]>([]);
  const [settled, setSettled] = useState<number | null>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onItem = (item: number) => {
    setJourney(prev =>
      (prev[prev.length - 1] === item ? prev : [...prev, item]).slice(-8),
    );
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => setSettled(item), 400);
  };

  return (
    // Plain background so the blank is unmistakable: a colored page filling the
    // screen = OK; only this overlay on the grey background = BUG (blank).
    <View style={styles.fill}>
      <LegendList
        style={styles.fill}
        data={DATA}
        horizontal
        rtl={RTL}
        pagingEnabled
        bounces={false}
        recycleItems={RECYCLE}
        initialScrollIndex={INITIAL}
        drawDistance={W}
        getFixedItemSize={() => W}
        estimatedListSize={{ width: W, height: H }}
        keyExtractor={keyOf}
        onViewableItemsChanged={({ viewableItems }) => {
          const item = viewableItems[0]?.item;
          if (item != null) onItem(item);
        }}
        renderItem={({ item }) => (
          <View style={[styles.page, { backgroundColor: hue(item) }]}>
            <Text style={styles.big}>{item}</Text>
          </View>
        )}
      />
      <View style={styles.overlay} pointerEvents="none">
        <Text style={styles.line}>{`rtl=${String(RTL)}  recycleItems=${String(RECYCLE)}  initialScrollIndex=${INITIAL}`}</Text>
        <Text style={styles.line}>{`requested item ${INITIAL + 1} · onViewable journey: ${journey.join(' → ') || '…'}`}</Text>
        <Text style={styles.line}>{`onViewable settled: ${settled == null ? '…' : settled}`}</Text>
        <Text style={[styles.line, styles.verdict]}>
          VISUAL CHECK — colored page visible = OK · only this overlay on grey =
          BUG (blank). onViewable reports item 1 either way, so trust the screen.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#3a3a3a' },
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
  verdict: { fontWeight: '800', marginTop: 6, fontSize: 16 },
});
