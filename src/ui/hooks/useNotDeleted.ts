import {useMemo} from 'react';
import {useUndo} from '../context/UndoContext';

/** The rows without those just deleted, which the strip at the bottom can still bring back. */
export const useNotDeleted = <T extends {id: string}>(rows: readonly T[]): readonly T[] => {
  const {hidden} = useUndo();
  return useMemo(() => (hidden.size === 0 ? rows : rows.filter(({id}) => !hidden.has(id))), [rows, hidden]);
};
