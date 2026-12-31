// ONB-R5 the pictures of the intro. The game ships all of them for other screens. Pure: no Phaser, no DOM.
export const INTRO_ART = {
  bg: '/bg/aqua-marsh.webp',
  whole: '/marble/egg-common-whole.webp',
  top: '/marble/egg-common-top.webp',
  bottom: '/marble/egg-common-bottom.webp',
  mango: '/items/mango.webp',
  burst: '/items/eat_burst.webp',
  fence: '/rigs/fence/fence.webp',
  rock: '/rigs/rock/rock.webp',
} as const;
export type IntroPicture = keyof typeof INTRO_ART;
