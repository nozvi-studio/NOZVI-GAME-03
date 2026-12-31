// D4-P4-R3 Loadout DOM screen over loadoutView/loadoutEdit (Aqua Marsh Mystic orb slots + META3-R23 horizontal expandable skill cards). Pure: no Phaser.
import type { SkillId } from '../../../core';
import { initEdit, tapCard, tapSlot, type LoadoutEditState } from '../../flow/loadoutEdit';
import { loadoutView } from '../../flow/loadoutView';
import { shakeDenied, staggerEnter } from '../animate';
import { icon } from '../icons';
import { mountMysticBackdrop } from '../mysticBackdrop';
import { mysticButtonIcon, mysticPageTitleSvg, mysticPlayIcon } from '../mysticIcons';
import type { ScreenRender } from '../uiBridge';
import { mountGuide } from './guideMount';
import { ctaButton, el, roundIconBtn } from './screenParts';

const SKILL_ART: Record<SkillId, string> = {
  slowmo: '/skills/slowmo.webp',
  tailSnip: '/skills/tailSnip.webp',
  shield: '/skills/shield.webp',
  mangoRain: '/skills/mangoRain.webp',
};

const SKILL_TONE: Record<SkillId, string> = {
  slowmo: 'is-slowmo',
  tailSnip: 'is-snip',
  shield: 'is-shield',
  mangoRain: 'is-rain',
};

// D4-P4-R3 Loadout DOM screen over loadoutView/loadoutEdit (single-border selection).
export const loadoutScreen: ScreenRender = (root, ctx) => {
  const { bridge, params, clock } = ctx;
  const { session, balance, synth, t } = bridge;
  if (!balance) return;

  const startLevel = typeof params?.level === 'number' ? params.level : (session.lastStartLevel() ?? session.homeModel().defaultStart);
  const fromResults = params?.fromResults === true; // NAV-R8 / NAV-R11 two modes
  let edit: LoadoutEditState = initEdit(session.loadoutModel());
  let expanded: SkillId | null = null; // META3-R23 one card shows its description at a time

  const screen = el('div', `d4-screen d4-loadout d4-backdrop-pattern${fromResults ? '' : ' is-tab'}`);

  const header = el('header', 'd4-loadout-header');
  const leadSlot: HTMLElement = fromResults
    ? roundIconBtn('back', 'loadout-back', t('loadout.back'), () => {
      synth.play('uiTap');
      bridge.goHome();
    })
    : el('span', 'd4-nav-spacer', { 'aria-hidden': 'true' });
  if (fromResults) leadSlot.innerHTML = mysticButtonIcon('back');
  const titleEl = el('h1', 'd4-loadout-title d4-mystic-title-wrap');
  const titleSr = el('span', 'd4-sr-only', { 'data-qa': 'loadout-title' });
  // I18N-R2 Visible SVG title and accessible slot descriptions use whole templates.
  titleEl.innerHTML = mysticPageTitleSvg(t('skill.loadoutTitle'));
  titleEl.appendChild(titleSr);
  // META3-R24 no snake portrait and no note in the header: lead slot + title + spacer only.
  header.append(leadSlot, titleEl, el('span', 'd4-loadout-spacer'));

  const slotsRow = el('div', 'd4-loadout-slots');
  const grid = el('div', 'd4-loadout-grid');

  const go = (): void => {
    synth.play('uiGo');
    session.confirmLoadout(edit.selection);
    bridge.startRun(startLevel, 'home');
  };
  let footer: HTMLElement | null = null;
  if (fromResults) {
    const goBtn = ctaButton('loadout-play', t('home.playBig'), 'green', go);
    goBtn.insertAdjacentHTML('afterbegin', mysticPlayIcon());
    goBtn.classList.add('d4-home-play', 'd4-loadout-play');
    goBtn.classList.add('is-idle');
    footer = el('footer', 'd4-loadout-footer');
    footer.appendChild(goBtn);
  }

  if (fromResults) {
    screen.append(header, slotsRow, grid);
  } else {
    const scroller = el('div', 'd4-loadout-scroll'); // NAV-R8 the tab's scroll area sits below the pill row; the screen (and its backdrop) stays put
    scroller.append(header, slotsRow, grid);
    screen.appendChild(scroller);
  }
  if (footer) screen.appendChild(footer);
  const disposeBackdrop = mountMysticBackdrop(screen);
  root.appendChild(screen);

  // META3-R23 keyboard focus survives a re-render: remember the focused card control, refocus it (EQUIP that became IN USE falls back to the card's main button).
  const render = (): void => {
    const focused = grid.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    const focusCard = focused?.closest<HTMLElement>('[data-qa^="loadout-card-"]')?.getAttribute('data-qa') ?? null;
    const focusEquip = !!focused?.classList.contains('d4-skill-equip');
    draw();
    if (focusCard) {
      const card = grid.querySelector<HTMLElement>(`[data-qa="${focusCard}"]`);
      const target = (focusEquip ? card?.querySelector<HTMLElement>('.d4-skill-equip') : null) ?? card?.querySelector<HTMLElement>('.d4-skill-row-main');
      target?.focus();
    }
  };
  const draw = (): void => {
    const view = loadoutView(edit, balance, { level: startLevel, carried: session.homeModel().carriedEnergy });
    titleSr.textContent = t(view.titleKey);

    slotsRow.innerHTML = '';
    for (const s of view.slots) {
      const tone = s.skill ? SKILL_TONE[s.skill] : 'is-empty';
      const cls = `d4-loadout-slot ${tone}${s.active ? ' is-active' : ''}`;
      const slotBtn = el('button', cls, {
        type: 'button',
        'data-qa': `loadout-slot-${s.index}`,
        'aria-label': s.skill ? t('a11y.loadoutSlotSkill', { n: s.index + 1, skill: t(`skill.${s.skill}.name`) }) : t(`loadout.slot${s.index + 1}`),
      });
      const tag = el('span', 'd4-slot-tag');
      tag.textContent = t(`loadout.slot${s.index + 1}`).toUpperCase();
      const orb = el('span', 'd4-slot-orb');
      if (s.skill) {
        orb.appendChild(el('img', 'd4-skill-img', {
          src: SKILL_ART[s.skill],
          alt: '',
          decoding: 'async',
          draggable: 'false',
        }));
      } else {
        const plus = el('span', 'd4-slot-plus');
        plus.textContent = '+';
        orb.appendChild(plus);
      }
      slotBtn.append(tag, orb);
      slotBtn.addEventListener('click', () => {
        const next = tapSlot(edit, s.index);
        if (next !== edit) {
          const changed = next.selection !== edit.selection;
          edit = next;
          if (!fromResults && changed) session.confirmLoadout(edit.selection); // NAV-R8 tab mode saves every change; the next PLAY from Home uses it
          synth.play('uiTap');
          render();
        }
      });
      slotsRow.appendChild(slotBtn);
    }

    // META3-R23 horizontal skill cards: body toggles the description, EQUIP (or the IN USE label) sits at the right.
    grid.innerHTML = '';
    for (const c of view.cards) {
      const isOpen = expanded === c.id;
      const cls = `d4-skill-row${c.locked ? ' is-locked' : c.slot !== null ? ' is-selected' : ''}${isOpen ? ' is-open' : ''}`;
      const row = el('div', cls, { role: 'group', 'data-qa': `loadout-card-${c.id}` });
      const descId = `loadout-desc-${c.id}`;

      const main = el('button', 'd4-skill-row-main', { type: 'button', 'aria-expanded': isOpen ? 'true' : 'false', 'aria-controls': descId });
      const media = el('span', `d4-skill-medallion ${SKILL_TONE[c.id]}`);
      media.appendChild(el('img', 'd4-skill-img', {
        src: c.locked ? SKILL_ART[c.id].replace('.webp', '-locked.webp') : SKILL_ART[c.id],
        alt: '',
        decoding: 'async',
        draggable: 'false',
      }));
      if (c.locked) {
        const lockOverlay = el('span', 'd4-skill-lock-badge');
        lockOverlay.innerHTML = icon('lock', { size: 18 });
        media.appendChild(lockOverlay);
      }

      const text = el('span', 'd4-skill-row-text');
      const name = el('span', 'd4-skill-name');
      name.textContent = t(c.nameKey);
      const pill = el('span', c.locked ? 'd4-skill-pill is-locked' : 'd4-skill-pill is-cost');
      if (c.locked) {
        pill.textContent = t('hud.chipShort', { level: c.unlockLevel });
      } else {
        pill.innerHTML = `${icon('bolt', { size: 13 })}<span>${c.cost}</span>`;
      }
      text.append(name, pill);
      // META3-R23 reserved for skill-level bars (GDD Parking lot)
      main.append(media, text, el('span', 'd4-skill-row-gap', { 'aria-hidden': 'true' }));
      main.addEventListener('click', () => {
        expanded = expanded === c.id ? null : c.id;
        synth.play('uiTap');
        render();
      });
      row.appendChild(main);

      if (c.slot !== null) {
        const inUse = el('span', 'd4-skill-inuse', { 'data-qa': `loadout-inuse-${c.id}` });
        inUse.textContent = t('loadout.inUse');
        row.appendChild(inUse);
      } else if (!c.locked) {
        const equip = el('button', 'd4-skill-equip', { type: 'button', 'data-qa': `loadout-equip-${c.id}` });
        equip.textContent = t('loadout.equip');
        equip.addEventListener('click', (ev) => {
          ev.stopPropagation(); // META3-R23 EQUIP never toggles the description
          const next = tapCard(edit, c.id);
          if (next === edit) {
            synth.play('nope');
            shakeDenied(equip, clock);
            return;
          }
          edit = next;
          if (!fromResults) session.confirmLoadout(edit.selection); // NAV-R8 tab mode saves every change; the next PLAY from Home uses it
          synth.play('uiTap');
          render();
          guide.equipped(); // ONB-R17
        });
        row.appendChild(equip);
      }

      const descWrap = el('div', 'd4-skill-desc', { id: descId, 'data-qa': `loadout-desc-${c.id}` });
      if (!isOpen) descWrap.setAttribute('hidden', '');
      const descText = el('p', 'd4-skill-desc-text');
      descText.textContent = c.desc ? t(c.desc.key, c.desc.vars) : t('loadout.unlocksAt', { level: c.unlockLevel });
      descWrap.appendChild(descText);
      row.appendChild(descWrap);
      grid.appendChild(row);
    }
  };

  render();
  const cancelStagger = staggerEnter(screen, { clock });
  const guide = mountGuide('loadout', root, ctx);

  return () => {
    guide.dispose();
    cancelStagger();
    disposeBackdrop();
    screen.remove();
  };
};
