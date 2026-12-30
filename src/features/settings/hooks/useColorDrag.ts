import {useMemo, useState} from 'react';
import type {LayoutChangeEvent} from 'react-native';
import {Gesture} from 'react-native-gesture-handler';
import {scheduleOnRN} from 'react-native-worklets';

interface Place {
  x: number;
  y: number;
}

/** A finger on a field of colours: where it is, 0 to 1 each way, from the first touch until it is lifted. */
export const useColorDrag = (testID: string, onMove: (place: Place) => void, onLift: (place: Place) => void) => {
  const [size, setSize] = useState({width: 0, height: 0});
  const gesture = useMemo(() => {
    const tell = (to: (place: Place) => void, x: number, y: number) => {
      if (size.width > 0 && size.height > 0) {
        to({x: Math.min(1, Math.max(0, x / size.width)), y: Math.min(1, Math.max(0, y / size.height))});
      }
    };
    const move = (x: number, y: number) => tell(onMove, x, y);
    const lift = (x: number, y: number) => tell(onLift, x, y);
    return Gesture.Pan()
      .withTestId(testID)
      .minDistance(0)
      .maxPointers(1)
      .onBegin(event => {
        'worklet';
        scheduleOnRN(move, event.x, event.y);
      })
      .onUpdate(event => {
        'worklet';
        scheduleOnRN(move, event.x, event.y);
      })
      .onFinalize(event => {
        'worklet';
        scheduleOnRN(lift, event.x, event.y);
      });
  }, [testID, size, onMove, onLift]);
  const onLayout = (event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    setSize({width, height});
  };
  return {gesture, size, onLayout};
};
