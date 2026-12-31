// ONB-R1..R4, R20 where a new player stands. Pure. `free` = skipped, the first run is still to play; `dot` = Skill was not opened yet.
export const ONBOARDING_STEPS = ['intro', 'egg', 'play', 'free', 'skill', 'shop', 'dot', 'done'] as const;
export type OnboardingStep = typeof ONBOARDING_STEPS[number];

const NEXT: Partial<Record<OnboardingStep, OnboardingStep>> = { intro: 'egg', egg: 'play', skill: 'shop', shop: 'done', dot: 'done' };
const SKIPPED: Partial<Record<OnboardingStep, OnboardingStep>> = { intro: 'free', egg: 'free', play: 'free', skill: 'dot', shop: 'done' };

/** `play` and `free` stay: only the end of the first run leads on. */
export const nextStep = (step: OnboardingStep): OnboardingStep => NEXT[step] ?? step;
export const skippedStep = (step: OnboardingStep): OnboardingStep => SKIPPED[step] ?? step;
export const firstRunOpen = (step: OnboardingStep): boolean => step === 'intro' || step === 'egg' || step === 'play' || step === 'free';
/** ONB-R21 the icon of the daily gift appears with `done` or `dot`. */
export const giftShown = (step: OnboardingStep): boolean => step === 'dot' || step === 'done';
/** ONB-R15 the guide goes on only for a player who followed it. */
export const stepAfterFirstRun = (step: OnboardingStep): OnboardingStep => (step === 'play' ? 'skill' : 'dot');
/** ONB-R2 a save without a known step belongs to somebody who has played. */
export const validStep = (value: unknown): OnboardingStep => ONBOARDING_STEPS.find(step => step === value) ?? 'done';
