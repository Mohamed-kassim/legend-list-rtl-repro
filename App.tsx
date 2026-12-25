import { LegendList, type LegendListRef } from '@legendapp/list/react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

/**
 * Repro (@legendapp/list 4.0.0-next.10): a paged horizontal list with fixed,
 * full-width items does not keep its page when the list width changes.
 *
 * Width changes happen on foldables (fold / unfold), in split view and on
 * rotation. Here a button resizes the list's container between 100% and 60%
 * of the screen, which gives the same width change on any phone.
 *
 * Expected after a resize: the same item (300) fills the viewport, aligned.
 * The overlay shows the reported item and how far the page is from the
 * viewport edge ("misaligned by N px").
 */
const RTL = true;
const INITIAL = 299; // item 300
const TOTAL = 604;
const DATA = Array.from({ length: TOTAL }, (_, i) => i + 1);
const hue = (item: number) => `hsl(${(item * 53) % 360}, 70%, 35%)`;
const keyOf = (item: number) => String(item);

export default function App() {
  const listRef = useRef<LegendListRef>(null);
  const [narrow, setNarrow] = useState(false);
  const { width: screen } = useWindowDimensions();
  const width = Math.round(narrow ? screen * 0.6 : screen);
  const [journey, setJourney] = useState<number[]>([]);
  const [status, setStatus] = useState('');

  const getFixedItemSize = useCallback(() => width, [width]);

  // After each width change, report where the list really is.
  useEffect(() => {
    const t = setTimeout(() => {
      const s = listRef.current?.getState();
      if (!s) return;
      const page = s.scroll / width;
      const off = Math.round((page - Math.round(page)) * width);
      setStatus(
        `width ${width} · scroll ${Math.round(s.scroll)} → item ${Math.round(page) + 1}` +
          (off ? ` · misaligned by ${off} px` : ' · aligned'),
      );
    }, 1500);
    return () => clearTimeout(t);
  }, [width]);

  const rapid = () => {
    for (let i = 0; i < 8; i++) setTimeout(() => setNarrow(n => !n), i * 350);
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.frame, { width }]}>
        <LegendList
          ref={listRef}
          style={styles.fill}
          data={DATA}
          horizontal
          rtl={RTL}
          pagingEnabled
          bounces={false}
          initialScrollIndex={INITIAL}
          // Works around #476 on v4: the first page is blank until we scroll
          // once more. Kept here so only the width change is tested.
          onLoad={() => requestAnimationFrame(() => listRef.current?.scrollToIndex({ animated: false, index: INITIAL }))}
          drawDistance={width}
          getFixedItemSize={getFixedItemSize}
          keyExtractor={keyOf}
          onViewableItemsChanged={({ viewableItems }) => {
            const item = viewableItems[0]?.item;
            if (item != null)
              setJourney(p => (p[p.length - 1] === item ? p : [...p, item]).slice(-8));
          }}
          renderItem={({ item }) => (
            <View style={[styles.page, { width, backgroundColor: hue(item) }]}>
              <Text style={styles.big}>{item}</Text>
            </View>
          )}
        />
      </View>
      <View style={styles.overlay} pointerEvents="box-none">
        <Text style={styles.line}>{`rtl=${String(RTL)} · start item ${INITIAL + 1}`}</Text>
        <Text style={styles.line}>{`viewable: ${journey.join(' → ') || '…'}`}</Text>
        <Text style={[styles.line, styles.bold]}>{status || '(resize to test)'}</Text>
        <View style={styles.row}>
          <Pressable testID="resize" style={styles.btn} onPress={() => setNarrow(n => !n)}>
            <Text style={styles.btnText}>Resize</Text>
          </Pressable>
          <Pressable testID="rapid" style={styles.btn} onPress={rapid}>
            <Text style={styles.btnText}>Rapid ×8</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#111' },
  frame: { flex: 1 },
  fill: { flex: 1 },
  page: { height: '100%', alignItems: 'center', justifyContent: 'center' },
  big: { color: '#fff', fontSize: 140, fontWeight: '900' },
  overlay: { position: 'absolute', bottom: 40, left: 12, right: 12, backgroundColor: 'rgba(0,0,0,0.8)', padding: 12, borderRadius: 8 },
  line: { color: '#e2e8f0', fontSize: 15, marginVertical: 1 },
  bold: { fontWeight: '800', fontSize: 16, marginTop: 4 },
  row: { flexDirection: 'row', gap: 10, marginTop: 10 },
  btn: { flex: 1, backgroundColor: '#2563eb', paddingVertical: 12, borderRadius: 6, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
