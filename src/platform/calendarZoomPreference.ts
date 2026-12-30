import {createMmkvPreference, wholeNumber} from './mmkvPreference';

/** How far the calendar's hours are drawn out by pinching, in percent of their usual height: a day's, and a week's. */
export const dayZoomPreference = createMmkvPreference('calendarDayZoom', wholeNumber, 100);
export const weekZoomPreference = createMmkvPreference('calendarWeekZoom', wholeNumber, 100);
