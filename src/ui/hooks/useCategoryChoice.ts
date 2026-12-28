import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useAppSelector} from '../../store/hooks';
import {selectUserId} from '../../store/slices/userIdSlice';
import {selectActiveCategories, selectCategoryData} from '../../store/slices/categoryDataSlice';
import {rankQuickCategories} from '../../data/services/categoryService';
import {findCategoryIdForTimeTitle, getRecentCategoryIds} from '../../data/services/timeService';
import {appendErrorLog} from '../../platform/errorLog';
import type {CategoryData} from '../../domain/types';

/** How long typing must pause before the title is looked up, as in the expense form. */
const HISTORY_PAUSE_MS = 400;

/**
 * The category of a task or a stretch of time: optional, and filled in from what the same words were
 * last given (time first, then money: "Taxi" finds the category taxi money goes to). A tap on a chip
 * takes over for good. The words it opened with are not looked up: they keep the category they were
 * saved with, none included, or opening an entry would already have changed it.
 */
export const useCategoryChoice = (title: string, opening: string | null, chosenAlready: boolean) => {
  const userId = useAppSelector(selectUserId);
  const active = useAppSelector(selectActiveCategories);
  const all = useAppSelector(selectCategoryData);
  const [categoryId, setCategoryId] = useState<string | null>(opening);
  const [byHand, setByHand] = useState(chosenAlready);
  const [fromHistory, setFromHistory] = useState(false);
  const [used, setUsed] = useState<readonly string[]>([]);
  const lookup = useRef(0);
  const [openingTitle] = useState(title);

  useEffect(() => {
    if (!userId) {
      return undefined;
    }
    let live = true;
    getRecentCategoryIds(userId)
      .then(ids => {
        if (live) {
          setUsed(ids);
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
    return () => {
      live = false;
    };
  }, [userId]);

  useEffect(() => {
    if (byHand || !userId) {
      return undefined;
    }
    const ticket = ++lookup.current;
    if (title === openingTitle) {
      setCategoryId(opening);
      setFromHistory(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      findCategoryIdForTimeTitle(userId, title)
        .then(id => {
          if (ticket !== lookup.current) {
            return; // the title changed again since
          }
          const known = id !== null && active.some(category => category.id === id) ? id : null;
          setCategoryId(known);
          setFromHistory(known !== null);
        })
        .catch((error: unknown) => appendErrorLog(error, false));
    }, HISTORY_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [title, openingTitle, opening, byHand, userId, active]);

  /** Chosen with the words it belongs to (a task, something done before): no lookup may change it. */
  const settle = useCallback((id: string | null) => {
    lookup.current++;
    setByHand(id !== null);
    setFromHistory(false);
    setCategoryId(id);
  }, []);
  const toggle = useCallback((category: CategoryData) => {
    lookup.current++;
    setByHand(true);
    setFromHistory(false);
    setCategoryId(current => (current === category.id ? null : category.id));
  }, []);

  const selected = all.find(category => category.id === categoryId);
  const categories = useMemo(() => {
    const ranked = rankQuickCategories(active, used);
    // One that was archived since is still this row's own: shown last, and kept unless changed.
    return selected && !selected.categoryStatus ? [...ranked, selected] : ranked;
  }, [active, used, selected]);

  return {categoryId, selected, categories, fromHistory, toggle, settle};
};
