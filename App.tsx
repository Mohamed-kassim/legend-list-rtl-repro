import { LegendList, type LegendListRef } from '@legendapp/list/react-native';
import { useRef, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';

/**
 * Repro (@legendapp/list 4.0.0-next.10, iOS): a horizontal RTL list with
 * bounces on. Open on the last item (604), then swipe past it. iOS lets the
 * scroll view bounce past the end, and the list goes blank instead of bouncing
 * back to item 604.
 *
 * With bounces={false} the list stays on 604 (our workaround). Android has no
 * bounce, so it's iOS only.
 */
const BOUNCES = true;
const TOTAL = 604;
const LAST = TOTAL - 1;
const W = Dimensions.get('window').width;
const DATA = Array.from({ length: TOTAL }, (_, i) => i + 1);
const hue = (item: number) => `hsl(${(item * 53) % 360}, 70%, 35%)`;
const keyOf = (item: number) => String(item);
const fixed = () => W;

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
        bounces={BOUNCES}
        initialScrollIndex={LAST}
        drawDistance={W}
        getFixedItemSize={fixed}
        keyExtractor={keyOf}
        onViewableItemsChanged={({ viewableItems }) => {
          const item = viewableItems[0]?.item;
          if (item != null)
            setJourney(p => (p[p.length - 1] === item ? p : [...p, item]).slice(-10));
        }}
        renderItem={({ item }) => (
          <View style={[styles.page, { backgroundColor: hue(item) }]}>
            <Text style={styles.big}>{item}</Text>
          </View>
        )}
      />
      <View style={styles.overlay} pointerEvents="box-none">
        <Text style={styles.line}>{`rtl · bounces=${String(BOUNCES)} · last item ${TOTAL}`}</Text>
        <Text style={styles.line}>{`viewable: ${journey.join(' → ') || '…'}`}</Text>
        <Pressable testID="jump-last" style={styles.btn} onPress={() => ref.current?.scrollToIndex({ animated: false, index: LAST })}>
          <Text style={styles.btnText}>Jump to {TOTAL}</Text>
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
  btn: { marginTop: 10, backgroundColor: '#2563eb', paddingVertical: 12, borderRadius: 6, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
