// Dev preview helpers now live in the game module (MM-R21); the preview keeps its own default timings.
export { frameAtTime, laneRunPosition, marbleAboveFrame, recentBumperHits } from '../../src/game/marble/replayModel';
export const LANE_RUN_MS = 600;
export const BUMPER_FLASH_MS = 120;
