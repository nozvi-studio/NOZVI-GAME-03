// BOARD-ART-R10 the one picture with every board piece, and the names of its frames. Pure: no Phaser. Made by tools/art/boardArt.py.
export const BOARD_ART = {
  key: 'board-art', url: 'board/board.webp', kb: 110,
  frames: { key: 'board-art:frames', url: 'board/board.json' },
} as const;

export const BOARD_ART_FRAMES = [
  'spike_flat', 'spike_warn', 'spike_up',
  'gate_open', 'gate_warn', 'gate_closed',
  'coconut_shell', 'coconut_face', 'coconut_blink', 'coconut_trail',
  'lane_warn', 'lane_rest',
  'ice_a', 'ice_b', 'ice_warn', 'ice_arrow',
  'snip_wall',
  'jelly_body', 'jelly_pupil', 'jelly_lid', 'jelly_blink', 'pot_body', 'pot_eyes', 'pot_lid',
  'route_warn', 'route_rest',
  'hedge_warn', 'hedge_block', 'hedge_face', 'ring_warn', 'ring_edge', 'ring_block',
  'bomb_warn', 'bomb_body', 'bomb_hot', 'bomb_calm', 'bomb_panic', 'bomb_spark', 'bomb_area', 'bomb_area_hot',
  'blast_core', 'blast_arm', 'digit_1', 'digit_2', 'digit_3',
] as const;
export type BoardArtFrame = typeof BOARD_ART_FRAMES[number];
export type FrameTable = Partial<Record<BoardArtFrame, { x: number; y: number; w: number; h: number }>>;
