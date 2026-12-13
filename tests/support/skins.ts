// SKA-R15..R18 shared skin profile fixtures; each one passes its tier rules (SKA-R16).
export const COMMON_FIXTURE = { id: 'duck', tier: 'common', rig: true, marking: 'none', fx: {}, sfx: {}, fidgets: 0 };
export const RARE_FIXTURE = {
  id: 'hamster', tier: 'rare', rig: true, marking: 'spots', fx: { eat: 'star4', trail: 'crumb' }, sfx: {}, fidgets: 1,
};
export const EPIC_FIXTURE = {
  id: 'koi', tier: 'epic', rig: true, marking: 'koiPatches',
  fx: { eat: 'star4', trail: 'ring', death: 'petal', eatPop: 'ring', unlock: 'petal' },
  tailTip: { sizeCells: 0.6, swayDeg: 8, swayHz: 1.2, flickDeg: 18, flickMs: 150, droopDeg: 35, droopMs: 300 },
  sfx: { eat: 'skinKoiEat', death: 'skinKoiDeath' }, fidgets: 2,
};
