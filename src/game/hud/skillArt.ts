// RUN-LOOK-R6 the pictures of the four skills in a run, each in colour and in its "not enough energy" copy (tools/art/runLook.py). Pure: no Phaser.
import type { SkillId } from '../../core';

export type SkillPart = 'slowmoBody' | 'scissors' | 'shield' | 'mangoBig' | 'mangoSmall';
/** Width of a part for a height of 1, and the KB of both files. */
export const SKILL_PARTS: Record<SkillPart, { readonly ratio: number; readonly kb: number; readonly kbOff: number }> = {
  slowmoBody: { ratio: 124 / 160, kb: 9, kbOff: 7 }, scissors: { ratio: 160 / 148, kb: 11, kbOff: 8 }, shield: { ratio: 141 / 160, kb: 8, kbOff: 5 },
  mangoBig: { ratio: 123 / 160, kb: 7, kbOff: 5 }, mangoSmall: { ratio: 61 / 80, kb: 3, kbOff: 2 },
};
const file = (part: SkillPart, off: boolean): string => `${part}${off ? '-off' : ''}`;
export const skillPartKey = (part: SkillPart, off: boolean): string => `skill-part-${file(part, off)}`;
export const skillPartUrl = (part: SkillPart, off: boolean): string => `/skills/run/${file(part, off)}.webp`;

/** Height and place of every picture, in D3 px from the centre of the icon. The first one is the main picture, the others fall. */
export interface SkillLayer { readonly part: SkillPart; readonly h: number; readonly x: number; readonly y: number }
export const SKILL_LAYERS: Record<SkillId, readonly SkillLayer[]> = {
  slowmo: [{ part: 'slowmoBody', h: 39, x: 0, y: 0 }],
  tailSnip: [{ part: 'scissors', h: 36, x: 0, y: 0 }],
  shield: [{ part: 'shield', h: 35, x: 0, y: 0 }],
  mangoRain: [{ part: 'mangoBig', h: 30, x: 0, y: 2.5 }, { part: 'mangoSmall', h: 13, x: -13.7, y: -8.6 }, { part: 'mangoSmall', h: 13, x: 14.4, y: -5 }],
};
/** Clock hands: one pivot, length and rest angle (degrees from 12 o'clock); the first one turns while time is slow. */
export const CLOCK = { pivotY: 2.9, width: 3.4, hands: [{ length: 10, angle: 60 }, { length: 8, angle: -55 }] } as const;
