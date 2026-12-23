// the one timing vocabulary for the kit
// JS imports these directly, CSS reads them through the root vars from transitions.js
export const EXPAND_EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';
export const EXPAND_DUR = 280;

export const SLIDE_EASE = 'cubic-bezier(0.7, 0, 0.3, 1)';
export const SLIDE_DUR = 300;

// the panorama glide is an ease-out cubic
export const SWIPE_EASE = 'cubic-bezier(0.33, 1, 0.68, 1)';

export const TOAST_DUR = 1200;
export const TICKER_DUR = 90000;

export const reducedMotion = () =>
  typeof matchMedia !== 'undefined'
  && matchMedia('(prefers-reduced-motion: reduce)').matches;
