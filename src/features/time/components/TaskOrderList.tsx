import React, {useCallback, useEffect, useMemo} from 'react';
import {StyleSheet, View, useWindowDimensions, type AccessibilityActionEvent} from 'react-native';
import {GestureDetector, usePanGesture} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';
import {useTranslation} from 'react-i18next';
import {movedTo} from '../../../domain/taskGroups';
import type {TaskData} from '../../../domain/time';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useLargeText} from '../../../ui/hooks/useLargeText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {MIN_TOUCH, RADIUS, SPACE, gs} from '../../../ui/globalStyles';
import {TYPE} from '../../../ui/typeScale';

interface TaskOrderListProps {
  tasks: readonly TaskData[];
  /** Called once for a drop, or a screen reader's move, with every id in its new order. */
  onReorder: (ids: string[]) => void;
}

/** The rows stand on a fixed grid, so the finger's place divided by a step is a place in the list. */
const ROW = 56;
const GAP = 6;
/** At large text a name gets this many lines, and every row that height. */
const LARGE_LINES = 3;
const SPRING = {damping: 22, stiffness: 260, mass: 0.6} as const;

/** The tasks with no day, to be put in order by their handles. A screen reader moves them up and down instead. */
export const TaskOrderList: React.FC<TaskOrderListProps> = ({tasks, onReorder}) => {
  const {fontScale} = useWindowDimensions();
  const lines = useLargeText() ? LARGE_LINES : 1;
  const height = lines === 1 ? ROW : Math.max(ROW, Math.ceil(TYPE.body.lineHeight * fontScale * lines) + SPACE.lg);
  const key = tasks.map(task => task.id).join(' ');
  const ids = useMemo(() => key.split(' '), [key]);
  const order = useSharedValue<string[]>(ids);
  // What was read from the database is the order, also after a save.
  useEffect(() => {
    order.value = ids;
  }, [order, ids]);

  const move = useCallback(
    (id: string, by: -1 | 1) => {
      const from = order.value.indexOf(id);
      const to = from + by;
      if (from >= 0 && to >= 0 && to < order.value.length) {
        const next = movedTo(order.value, from, to);
        order.value = next;
        onReorder(next);
      }
    },
    [order, onReorder],
  );

  return (
    <View style={{height: tasks.length * (height + GAP)}}>
      {tasks.map(task => (
        <OrderRow
          key={task.id}
          id={task.id}
          title={task.title}
          count={tasks.length}
          height={height}
          lines={lines}
          order={order}
          onDrop={onReorder}
          onMove={move}
        />
      ))}
    </View>
  );
};

interface OrderRowProps {
  id: string;
  title: string;
  count: number;
  height: number;
  lines: number;
  order: SharedValue<string[]>;
  onDrop: (ids: string[]) => void;
  onMove: (id: string, by: -1 | 1) => void;
}

const OrderRow: React.FC<OrderRowProps> = ({id, title, count, height, lines, order, onDrop, onMove}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const step = height + GAP;
  const place = useDerivedValue(() => order.value.indexOf(id));
  const dragging = useSharedValue(false);
  const top = useSharedValue(0);
  const start = useSharedValue(0);

  const pan = usePanGesture({
    // A short hold first, so a scroll that begins on the handle still scrolls.
    activateAfterLongPress: 120,
    onActivate: () => {
      'worklet';
      start.value = place.value * step;
      top.value = start.value;
      dragging.value = true;
    },
    onUpdate: event => {
      'worklet';
      top.value = Math.min(Math.max(start.value + event.translationY, 0), (count - 1) * step);
      const to = Math.round(top.value / step);
      const from = order.value.indexOf(id);
      if (from >= 0 && to !== from) {
        const next = [...order.value];
        next.splice(from, 1);
        next.splice(to, 0, id);
        order.value = next;
      }
    },
    onDeactivate: () => {
      'worklet';
      dragging.value = false;
      scheduleOnRN(onDrop, order.value);
    },
  });
  const moved = useAnimatedStyle(() => ({
    top: dragging.value ? top.value : withSpring(place.value * step, SPRING),
    zIndex: dragging.value ? 2 : 1,
    transform: [{scale: withTiming(dragging.value ? 1.03 : 1, {duration: 120})}],
  }));
  const onAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'moveUp') {
      onMove(id, -1);
    } else if (event.nativeEvent.actionName === 'moveDown') {
      onMove(id, 1);
    }
  };

  return (
    <Animated.View
      style={[styles.row, {height}, moved]}
      accessible
      accessibilityLabel={title}
      accessibilityActions={[
        {name: 'moveUp', label: t('tasks.moveUp')},
        {name: 'moveDown', label: t('tasks.moveDown')},
      ]}
      onAccessibilityAction={onAction}
      testID={`order-${id}`}>
      <View style={[styles.card, {backgroundColor: colors.containerColor}]}>
        <PrimaryText token="body" weight="medium" numberOfLines={lines} style={gs.flex1}>
          {title}
        </PrimaryText>
        <GestureDetector gesture={pan}>
          <View style={[styles.handle, gs.center]} importantForAccessibility="no-hide-descendants">
            <Icon name="grip-vertical" size={20} color={colors.secondaryText} />
          </View>
        </GestureDetector>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  row: {position: 'absolute', left: 0, right: 0},
  card: {flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS.card, paddingLeft: SPACE.lg},
  handle: {width: MIN_TOUCH, height: MIN_TOUCH},
});
