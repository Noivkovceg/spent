import React from 'react';
import {StyleSheet, View} from 'react-native';
import {SPACE} from '../../../ui/globalStyles';
import {SpanFigures, SpanTitle} from './SpanSummary';

interface SpanHeadProps {
  title: string;
  ms: number;
  spent: number;
  /** How long the phone was in use; null while that is hidden or not known. */
  phoneMs: number | null;
  /** What can be shown or hidden, beside it. */
  children?: React.ReactNode;
}

/** Over a day, a week or a month: what it came to, and beside it what else can be shown. */
export const SpanHead: React.FC<SpanHeadProps> = ({title, ms, spent, phoneMs, children}) => (
  <View style={styles.head}>
    <View style={styles.line}>
      <SpanTitle title={title} />
      <View style={styles.layers}>{children}</View>
    </View>
    <SpanFigures title={title} ms={ms} spent={spent} phoneMs={phoneMs} />
  </View>
);

const styles = StyleSheet.create({
  head: {marginHorizontal: SPACE.lg, marginVertical: SPACE.sm, gap: 2},
  line: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.sm, minHeight: 40},
  layers: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6, flexShrink: 0},
});
