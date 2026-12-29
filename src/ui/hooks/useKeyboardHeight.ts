import {useEffect, useState} from 'react';
import {Keyboard} from 'react-native';

/** How much of the window the keyboard covers; 0 while it is away. For a page that is not a FormScroll. */
export const useKeyboardHeight = (): number => {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', event => setHeight(event.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
};
