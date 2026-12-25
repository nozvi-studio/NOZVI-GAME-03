// DBG-R3 neutral extension points of the DOM layer: what a screen announces and what it accepts from outside.

/** The host root fires these for every screen (not for modals), once per render. */
export const SCREEN_MOUNTED = 'ui:screen-mounted';
export const SCREEN_UNMOUNTED = 'ui:screen-unmounted';
export interface ScreenEventDetail { id: string; el: HTMLElement }

/** Sent to a screen's element: the save changed outside it, so read the model again and keep what is on screen. */
export const MODEL_CHANGED = 'ui:model-changed';
