import { LegendList, type LegendListRef } from '@legendapp/list/react-native';
import { useEffect, useRef, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';

/**
 * Repro (@legendapp/list 4.0.0-next.10, Android): a horizontal RTL list whose
 * data grows from 604 to 610 items while it moves to another item in the same
 * update (a Quran reader switching between two print layouts: 604 pages and
 * 610 pages, keeping the reader on the same verse, which is on another page
 * number in the new layout).
 *
 * "604 → 610 + move": grows the data and jumps from item 312 to item 306.
 * "604 → 610, same item": grows the data and stays on item 312.
 * Then swipe once to the next item and read the overlay.
 */
const RTL = true;
const START = 311; // item 312
const W = Dimensions.get('window').width;
const make = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const D604 = make(604);
const D610 = make(610);
const hue = (item: number) => `hsl(${(item * 53) % 360}, 70%, 35%)`;
const keyOf = (item: number) => String(item);
const fixed = () => W;

export default function App() {
  const listRef = useRef<LegendListRef>(null);
  const [data, setData] = useState(D604);
  const [target, setTarget] = useState<number | null>(null);
  const [journey, setJourney] = useState<number[]>([]);

  // Same order as the app: the data changes, then the list jumps to the new item.
  useEffect(() => {
    if (target != null) listRef.current?.scrollToIndex({ animated: false, index: target });
  }, [data, target]);

  const reset = () => {
    setTarget(null);
    setData(D604);
    setJourney([]);
    requestAnimationFrame(() => listRef.current?.scrollToIndex({ animated: false, index: START }));
  };

  return (
    <View style={styles.fill}>
      <LegendList
        ref={listRef}
        style={styles.fill}
        data={data}
        horizontal
        rtl={RTL}
        pagingEnabled
        bounces={false}
        initialScrollIndex={START}
        // Works around #476 on v4 (blank first page until one more scroll).
        onLoad={() => requestAnimationFrame(() => listRef.current?.scrollToIndex({ animated: false, index: START }))}
        drawDistance={W}
        getFixedItemSize={fixed}
        keyExtractor={keyOf}
        onViewableItemsChanged={({ viewableItems }) => {
          const item = viewableItems[0]?.item;
          if (item != null)
            setJourney(p => (p[p.length - 1] === item ? p : [...p, item]).slice(-8));
        }}
        renderItem={({ item }) => (
          <View style={[styles.page, { backgroundColor: hue(item) }]}>
            <Text style={styles.big}>{item}</Text>
          </View>
        )}
      />
      <View style={styles.overlay} pointerEvents="box-none">
        <Text style={styles.line}>{`rtl=${String(RTL)} · items ${data.length}`}</Text>
        <Text style={styles.line}>{`viewable: ${journey.join(' → ') || '…'}`}</Text>
        <View style={styles.row}>
          <Pressable testID="grow-move" style={styles.btn} onPress={() => { setData(D610); setTarget(305); }}>
            <Text style={styles.btnText}>604 → 610 + move</Text>
          </Pressable>
          <Pressable testID="grow-same" style={styles.btn} onPress={() => setData(D610)}>
            <Text style={styles.btnText}>604 → 610, same item</Text>
          </Pressable>
        </View>
        <Pressable testID="reset" style={[styles.btn, styles.reset]} onPress={reset}>
          <Text style={styles.btnText}>Reset to 604, item 312</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#111' },
  page: { width: W, height: '100%', alignItems: 'center', justifyContent: 'center' },
  big: { color: '#fff', fontSize: 140, fontWeight: '900' },
  overlay: { position: 'absolute', bottom: 40, left: 12, right: 12, backgroundColor: 'rgba(0,0,0,0.8)', padding: 12, borderRadius: 8 },
  line: { color: '#e2e8f0', fontSize: 15, marginVertical: 1 },
  row: { flexDirection: 'row', gap: 10, marginTop: 10 },
  btn: { flex: 1, backgroundColor: '#2563eb', paddingVertical: 12, borderRadius: 6, alignItems: 'center' },
  reset: { marginTop: 10, backgroundColor: '#475569' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
