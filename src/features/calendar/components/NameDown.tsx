import React from 'react';
import {StyleSheet, View} from 'react-native';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {TYPE} from '../../../ui/typeScale';

interface NameDownProps {
  title: string;
  /** From the top of its card, as long as the card is, and as wide. */
  length: number;
  width: number;
  scale: number;
  color?: string;
}

const PAD = 6;
/** Less than this and there is no name to read. */
const LEAST = 26;

/** A name written downwards, on a card too narrow for its words. */
export const NameDown: React.FC<NameDownProps> = ({title, length, width, scale, color}) => {
  const run = length - 2 * PAD;
  const line = TYPE.micro.lineHeight * scale;
  if (run < LEAST || width < line - 2) {
    return null;
  }
  return (
    <View
      pointerEvents="none"
      style={[styles.turned, {width: run, height: line, left: (width - run) / 2, top: PAD + (run - line) / 2}]}>
      <PrimaryText token="micro" weight="semibold" color={color} numberOfLines={1} maxFontSizeMultiplier={scale}>
        {title}
      </PrimaryText>
    </View>
  );
};

const styles = StyleSheet.create({
  turned: {position: 'absolute', transform: [{rotate: '90deg'}]},
});
