import { LegendList } from '@legendapp/list/react-native';
import { useRef, useState } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';

/**
 * Status on @legendapp/list 4.0.0-next.10 (Android, Galaxy A16): the mirror is
 * gone, but the list now opens BLANK. onViewableItemsChanged reports item 595,
 * nothing paints, and the first swipe jumps to item 604. It is blank with
 * RTL = false and with RECYCLE = false too, so on v4 it is not RTL-specific.
 *
 * Original report (3.0.6 to 3.1.2): a horizontal RTL LegendList with
 * `initialScrollIndex` near the end settles on the RTL *mirror* index instead
 * of the requested one.
 *
 * Requested item 595 (initialScrollIndex 594) → the list briefly reports 595,
 * then settles on item 10 = the RTL mirror (TOTAL - 1 - 594 = index 9).
 *
 * Toggle these to confirm the cause (all three independently fix it):
 *   RTL          = false  → settles on 595  (bug is RTL-specific)
 *   RECYCLE      = false  → settles on 595  (recycle makes the watchdog win the race)
 *   INITIAL near 0        → no visible bug  (small jumps settle before the watchdog)
 *
 * Root cause: Legend List keeps logical (LTR) scroll offsets and converts to the
 * native RTL coordinate at the native boundary. The initial-scroll watchdog/retry
 * path (`scrollToFallbackOffset`) dispatches the *unconverted* logical offset, so
 * when it wins the race against the bootstrap scroll's native onScroll round-trip
 * the list lands on the mirror. See README.md.
 */
const RTL = true;
const RECYCLE = true;
const INITIAL = 594; // initialScrollIndex → requested item 595

const { width: W, height: H } = Dimensions.get('window');
const TOTAL = 604;
const MIRROR = TOTAL - 1 - INITIAL; // index 9 → item 10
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
    // "Settled" = the item that stayed put for 400ms.
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => setSettled(item), 400);
  };

  return (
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
        <Text style={styles.line}>{`requested item ${INITIAL + 1} · RTL mirror item ${MIRROR + 1}`}</Text>
        <Text style={styles.line}>{`journey: ${journey.join(' → ') || '…'}`}</Text>
        <Text style={[styles.line, styles.verdict]}>
          {settled == null
            ? '(waiting to settle…)'
            : settled === INITIAL + 1
            ? `OK — settled on requested item ${settled}`
            : settled === MIRROR + 1
            ? `BUG — settled on RTL mirror item ${settled}`
            : `settled on item ${settled}`}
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
  verdict: { fontWeight: '800', marginTop: 6, fontSize: 18 },
});
