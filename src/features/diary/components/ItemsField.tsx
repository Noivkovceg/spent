import React, {useRef, useState} from 'react';
import {Pressable, StyleSheet, TextInput, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {bodyOf, itemsOf, type DiaryItem} from '../../../domain/diary';
import {MAX_TEXT} from '../../../domain/limits';
import {Icon} from '../../../ui/atoms/Icons';
import {IconButton} from '../../../ui/atoms/IconButton';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {typeStyle} from '../../../ui/typeScale';
import {MIN_TOUCH, SPACE, gs} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';

/** A thing on the list, known by a key of its own, so that the field being typed in stays itself as others come and go. */
interface Item extends DiaryItem {
  key: number;
}

type InputHandle = React.ComponentRef<typeof TextInput>;

interface ItemsFieldProps {
  /** The list as text, read once: from then on this field is the one that changes it. */
  body: string;
  onBody: (body: string) => void;
}

/** A list to tick off, written like text: Enter begins the next thing, Backspace on an empty one goes back a line. */
export const ItemsField: React.FC<ItemsFieldProps> = ({body, onBody}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const nextKey = useRef(0);
  const keyed = (item: DiaryItem): Item => ({...item, key: nextKey.current++});
  const [items, setItems] = useState<readonly Item[]>(() => {
    const read = itemsOf(body);
    return (read.length === 0 ? [{text: '', done: false}] : read).map(keyed);
  });
  // An empty list is begun at once; one that is opened to be read is not covered by the keyboard.
  const [focusOn, setFocusOn] = useState<number | null>(() => (body === '' ? (items[0]?.key ?? null) : null));
  const inputs = useRef(new Map<number, InputHandle>());

  const put = (next: readonly Item[]) => {
    setItems(next);
    onBody(bodyOf(next));
  };
  /** New things after the one at `key`, or at the end; the last of them can be typed in at once. */
  const addAfter = (key: number | null, texts: readonly string[], replacing?: Item) => {
    const made = texts.map(text => keyed({text, done: false}));
    const at = key === null ? items.length : items.findIndex(item => item.key === key) + 1;
    put(
      [...items.slice(0, at), ...made, ...items.slice(at)].map(item =>
        item.key === replacing?.key ? replacing : item,
      ),
    );
    setFocusOn(made.at(-1)?.key ?? null);
  };
  const type = (item: Item, text: string) => {
    // Something with several lines, pasted in, is several things.
    const [first = '', ...rest] = text.split(/\r?\n/);
    const lines = rest.filter(line => line.trim() !== '');
    if (lines.length > 0) {
      addAfter(item.key, lines, {...item, text: first});
    } else {
      put(items.map(other => (other.key === item.key ? {...item, text: first} : other)));
    }
  };
  const remove = (item: Item, back: boolean) => {
    if (back) {
      const before = items[items.findIndex(({key}) => key === item.key) - 1];
      if (!before) {
        return;
      }
      inputs.current.get(before.key)?.focus();
    }
    put(items.filter(({key}) => key !== item.key));
  };

  const line = (item: Item) => (
    <View key={item.key} style={[gs.row, styles.line]}>
      <Pressable
        onPress={() => put(items.map(other => (other.key === item.key ? {...item, done: !item.done} : other)))}
        accessibilityRole="checkbox"
        accessibilityState={{checked: item.done}}
        accessibilityLabel={item.text || t('diary.item')}
        style={gs.minTouchBox}>
        <Icon
          name={item.done ? 'square-check' : 'square'}
          size={22}
          color={item.done ? colors.secondaryText : colors.primaryText}
        />
      </Pressable>
      <TextInput
        ref={input => {
          if (input) {
            inputs.current.set(item.key, input);
          } else {
            inputs.current.delete(item.key);
          }
        }}
        value={item.text}
        onChangeText={text => type(item, text)}
        onSubmitEditing={() => addAfter(item.key, [''])}
        onKeyPress={({nativeEvent}) => {
          if (nativeEvent.key === 'Backspace' && item.text === '') {
            remove(item, true);
          }
        }}
        multiline
        submitBehavior="submit"
        returnKeyType="next"
        autoCapitalize="sentences"
        autoFocus={item.key === focusOn}
        maxLength={MAX_TEXT}
        placeholder={t('diary.item')}
        placeholderTextColor={colors.secondaryText}
        accessibilityLabel={t('diary.item')}
        testID={`item-${item.key}`}
        style={[
          gs.flex1,
          gs.noFontPadding,
          styles.words,
          {color: item.done ? colors.secondaryText : colors.primaryText},
          item.done ? styles.done : undefined,
        ]}
      />
      <IconButton
        icon="x"
        color={colors.secondaryText}
        accessibilityLabel={t('diary.removeItem', {name: item.text})}
        onPress={() => remove(item, false)}
      />
    </View>
  );

  const left = items.filter(({done}) => !done);
  const done = items.filter(item => item.done);
  return (
    <View>
      {left.map(line)}
      <Pressable
        onPress={() => addAfter(left.at(-1)?.key ?? null, [''])}
        accessibilityRole="button"
        testID="add-item"
        style={[gs.rowCenter, styles.add]}>
        <View style={gs.minTouchBox}>
          <Icon name="plus" size={22} color={colors.secondaryText} />
        </View>
        <PrimaryText token="body" color={colors.secondaryText}>
          {t('diary.addItem')}
        </PrimaryText>
      </Pressable>
      {done.length > 0 ? (
        <PrimaryText token="meta" color={colors.secondaryText} style={styles.doneHeading}>
          {t('diary.doneItems', {count: done.length})}
        </PrimaryText>
      ) : null}
      {done.map(line)}
    </View>
  );
};

const styles = StyleSheet.create({
  line: {alignItems: 'flex-start', marginLeft: -SPACE.md},
  // One line sits on the box's middle; more of them grow down from it.
  words: {...typeStyle('body'), minHeight: MIN_TOUCH, paddingTop: 13, paddingBottom: 10},
  done: {textDecorationLine: 'line-through'},
  add: {minHeight: MIN_TOUCH, marginLeft: -SPACE.md},
  doneHeading: {marginTop: SPACE.lg, marginBottom: SPACE.xs},
});
