import tuning from '../../../../config/balance.json';
import { APP_INFO } from '../../config/appInfo';
import type { SettingsGroupId, VolumeSetting } from '../../flow/settingsView';
// D4-P4-R2 Settings DOM screen over settingsView/togglePatch (full-screen and overlay sheet). Pure: no Phaser.
import { resolveDisplay } from '../../../meta';
import { applySettings, settingsExit, settingsView, togglePatch, type SettingsEntry, type SettingsToggle } from '../../flow/settingsView';
import { osDisplay } from '../../render/palette';
import { isReducedMotion, staggerEnter } from '../animate';
import { mountMysticBackdrop } from '../mysticBackdrop';
import { mysticButtonIcon, mysticGroupIcon, mysticMailIcon, mysticPageTitleSvg, mysticRowIcon, mysticSettingIcon } from '../mysticIcons';
import { scrim, sheet, toggle } from '../overlays/overlayParts';
import type { ScreenRender } from '../uiBridge';
import { getAudioEngine } from '../../audio/engine';
import { activeLocale, setLocale } from '../../i18n';
import { resolveLocale } from '../../i18n/detect';

// AUD-R13 the DOM layer owns the audio engine; flow/applySettings stays pure.
const setVolumes = (music: number, sfx: number): void => getAudioEngine().setVolumes(music, sfx);
import { el, roundIconBtn } from './screenParts';
import { createLangPicker, type LangPicker } from './langPicker';

// D4-P4-R2 Settings DOM screen over settingsView/togglePatch (full and overlay).
export const settingsScreen: ScreenRender = (root, ctx) => {
  const { bridge, params, clock } = ctx;
  const { session, synth, t, balance } = bridge;
  const entry: SettingsEntry = {
    overlay: params?.overlay === true,
    returnTo: typeof params?.returnTo === 'string' ? params.returnTo : undefined,
  };
  const onClosed = typeof params?.onClosed === 'function' ? (params.onClosed as () => void) : undefined;

  const exit = (): void => {
    synth.play('uiTap');
    const x = settingsExit(entry);
    if (x.action === 'close') onClosed?.();
    else bridge.goHome();
  };

  // Build rows once and update switch states in-place so CSS slide/bounce transitions run smoothly.
  const switches = new Map<SettingsToggle, ReturnType<typeof toggle>>();
  const syncSwitches = (): void => {
    const s = session.save().settings;
    const d = resolveDisplay(s, osDisplay());
    const v = settingsView(s, d);
    for (const r of v.rows) switches.get(r.id)?.set(r.on);
  };

  const pickers: LangPicker[] = [];
  const buildRows = (card: HTMLElement): void => {
    for (const p of pickers.splice(0)) p.dispose();
    const s = session.save().settings;
    const d = resolveDisplay(s, osDisplay());
    const v = settingsView(s, d);
    // AUD-R13 create native sliders once; input only mutates values and labels under the pointer.
    const volume = (r: (typeof v.volumes)[number], card: HTMLElement): void => {
      const row = el('div', 'd4-settings-row d4-settings-volume');
      const icon = el('span', 'd4-settings-icon', { 'aria-hidden': 'true' });
      icon.innerHTML = !entry.overlay && r.id === 'musicVolume' ? mysticRowIcon('music') : mysticSettingIcon('sound'); // META3-R13 tab: a leading icon on every row
      const copy = el('div', 'd4-settings-copy');
      const heading = el('div', 'd4-settings-volume-heading');
      const title = el('label', 'd4-settings-row-title', { for: `settings-${r.id}` });
      title.textContent = t(r.titleKey);
      const percent = el('span', 'd4-settings-percent', { 'data-qa': `settings-${r.id}-percent` });
      const slider = document.createElement('input');
      slider.type = 'range'; slider.min = '0'; slider.max = '1'; slider.step = String((balance?.audio ?? tuning.audio).volumeStep);
      slider.id = `settings-${r.id}`; slider.className = 'd4-settings-slider';
      slider.setAttribute('data-qa', `settings-${r.id}`);
      slider.setAttribute('aria-label', t(r.titleKey));
      const syncVolume = (id: VolumeSetting): void => {
        const value = session.save().settings[id];
        slider.value = String(value);
        const text = t('settings.percent', { n: Math.round(value * 100) });
        percent.textContent = text; slider.setAttribute('aria-valuetext', text);
        slider.style.setProperty('--fill', `${Math.round(value * 100)}%`); // META3-R13 the track's green fill
      };
      const saveVolume = (): void => {
        applySettings(session, { [r.id]: slider.valueAsNumber }, osDisplay(), setVolumes);
        synth.setOn(true);
        syncVolume(r.id);
      };
      slider.addEventListener('input', saveVolume);
      slider.addEventListener('change', () => {
        saveVolume();
        if (r.id === 'sfxVolume') synth.play('uiTap');
      });
      syncVolume(r.id);
      heading.append(title, percent); copy.append(heading, slider); row.append(icon, copy); card.append(row);
    };
    // I18N-R6 Persist immediately; an overlay keeps the run locale until Results/Home.
    const language = (card: HTMLElement): void => {
    const languageRow = el('div', 'd4-settings-row d4-settings-language');
    const languageTitle = el('span', 'd4-settings-row-title', { id: 'settings-language-label' });
    languageTitle.textContent = t(v.language.titleKey);
    // META3-R22 a custom dropdown replaces the native select (same save / locale-switch flow).
    const picker = createLangPicker({
      id: 'settings-language', qa: 'settings-language', label: t(v.language.titleKey),
      options: v.language.options, value: v.language.value ?? activeLocale,
      onTap: () => synth.play('uiTap'),
      onChange: id => {
        session.updateSettings({ language: id });
        if (entry.overlay) return;
        setLocale(resolveLocale(session.save().settings.language, navigator.languages, navigator.language));
        document.documentElement.lang = activeLocale;
        bridge.refreshNav?.(); // NAV-R1 the dock labels, aria and toast follow the new language
        renderTitle();
        switches.clear(); rebuild();
        root.querySelector<HTMLButtonElement>('[data-qa="settings-language"]')?.focus();
      },
    });
    pickers.push(picker);
    picker.button.removeAttribute('aria-label'); picker.button.setAttribute('aria-labelledby', 'settings-language-label settings-language');
    if (!entry.overlay) { // META3-R13 the tab keeps one leading-icon column on every row
      const langIcon = el('span', 'd4-settings-icon', { 'aria-hidden': 'true' });
      langIcon.innerHTML = mysticRowIcon('language');
      languageRow.append(langIcon);
    }
    languageRow.append(languageTitle, picker.el);
    // I18N-R6 Explain the deferred choice while preserving the run's active locale.
    if (entry.overlay) {
      const hint = el('small', 'd4-settings-language-hint', { id: 'settings-language-after-run' });
      hint.textContent = t('settings.language.afterRun');
      picker.button.setAttribute('aria-describedby', hint.id);
      languageRow.append(hint);
    }
    card.append(languageRow);
    };
    const toggleRow = (r: (typeof v.rows)[number], card: HTMLElement): void => {
      const row = el('div', 'd4-settings-row', { 'data-qa': `settings-row-${r.id}` });
      const iconWrap = el('span', 'd4-settings-icon');
      iconWrap.innerHTML = mysticSettingIcon(r.id);
      const copy = el('div', 'd4-settings-copy');
      const title = el('span', 'd4-settings-row-title');
      title.textContent = t(r.titleKey);
      copy.append(title);
      const sw = toggle(`settings-${r.id}`, t(r.titleKey), r.on, () => {
        const curS = session.save().settings;
        const curD = resolveDisplay(curS, osDisplay());
        const patch = togglePatch(curS, curD, r.id);
        applySettings(session, patch, osDisplay(), setVolumes);
        synth.setOn(true);
        synth.play('uiTap');
        if (r.id === 'reducedMotion') bridge.syncReducedMotion();
        syncSwitches();
        if (!isReducedMotion(card)) {
          sw.el.classList.remove('is-pop');
          void sw.el.offsetWidth;
          sw.el.classList.add('is-pop');
        }
      });
      switches.set(r.id, sw);
      row.append(iconWrap, copy, sw.el);
      card.appendChild(row);
    };
    const rowById = new Map(v.rows.map(r => [r.id as string, r]));
    if (entry.overlay) { // META3-R17 the Pause overlay keeps the flat list (Show Hints last), without the daily gift (ECO-R18)
      for (const r of v.volumes) volume(r, card);
      language(card);
      for (const r of v.rows) if (!r.tabOnly) toggleRow(r, card);
      return;
    }
    // META3-R13 grouped tab: AUDIO, GENERAL, GAMEPLAY, ABOUT.
    for (const g of v.groups) {
      const body = el('div', 'd4-settings-group-body');
      for (const id of g.rows) {
        if (id === 'musicVolume' || id === 'sfxVolume') volume(v.volumes.find(x => x.id === id)!, body);
        else if (id === 'language') language(body);
        else if (id === 'legal') { // META3-R21 Privacy Policy / Terms of Service, half width each, in a new tab
          const legal = el('div', 'd4-settings-legal');
          for (const [key, url] of [['privacy', APP_INFO.privacyUrl], ['terms', APP_INFO.termsUrl]] as const) {
            const a = el('a', 'd4-settings-legal-link', { href: url, target: '_blank', rel: 'noopener noreferrer', 'data-qa': `settings-${key}` });
            const lbl = el('span'); lbl.textContent = t(`settings.${key}`);
            const arrow = el('span', 'd4-settings-legal-arrow', { 'aria-hidden': 'true' }); arrow.textContent = '›';
            a.append(lbl, arrow); legal.append(a);
          }
          body.append(legal);
        } else if (id === 'version') {
          const ver = el('div', 'd4-settings-version', { 'data-qa': 'settings-version' });
          ver.textContent = t('settings.version', { v: APP_INFO.version }); body.append(ver);
        } else if (id === 'contact') {
          const a = el('a', 'd4-btn d4-btn--ghost d4-settings-contact', { href: `mailto:${APP_INFO.supportEmail}`, 'data-qa': 'settings-contact' });
          const mail = el('span', 'd4-contact-ico', { 'aria-hidden': 'true' }); mail.innerHTML = mysticMailIcon();
          const txt = el('span'); txt.textContent = t('settings.contact'); a.append(mail, txt); body.append(a);
        } else toggleRow(rowById.get(id)!, body);
      }
      card.append(groupSection(g.id, body));
    }
  };
  // META3-R13 a dark teal frame with a header tab (white icon + title) around a light card.
  const groupSection = (id: SettingsGroupId, body: HTMLElement): HTMLElement => {
    const sec = el('section', 'd4-settings-group', { 'data-qa': `settings-group-${id}` });
    const head = el('header', 'd4-settings-group-head');
    const ic = el('span', 'd4-settings-group-icon', { 'aria-hidden': 'true' });
    ic.innerHTML = mysticGroupIcon(id); // META3-R13 white glyph per group: audio note, general globe, gameplay gamepad, about info
    const ttl = el('span', 'd4-settings-group-title'); ttl.textContent = t(`settings.group.${id}`);
    head.append(ic, ttl); sec.append(head, body); return sec;
  };

  const titleEl = el('h1', entry.overlay ? 'd4-settings-title' : 'd4-settings-title d4-mystic-title-wrap',
    entry.overlay ? { 'data-qa': 'settings-title' } : undefined);
  const renderTitle = (): void => {
    if (entry.overlay) {
      titleEl.textContent = t('settings.title');
    } else {
      const sr = el('span', 'd4-sr-only', { 'data-qa': 'settings-title' });
      sr.textContent = t('settings.title');
      titleEl.innerHTML = mysticPageTitleSvg(t('settings.title'));
      titleEl.appendChild(sr);
    }
  };
  renderTitle();

  const card = el('div', entry.overlay ? 'd4-card d4-settings-card' : 'd4-settings-card d4-settings-noscroll');
  const rebuild = (): void => { card.replaceChildren(); buildRows(card); };
  buildRows(card);

  if (entry.overlay) {
    const backBtn = roundIconBtn('back', 'settings-back', t('loadout.back'), exit);
    backBtn.innerHTML = mysticButtonIcon('back');
    const header = el('header', 'd4-settings-header');
    header.append(backBtn, titleEl, el('span'));
    const backdrop = scrim('is-frost');
    const dlg = sheet('settings-sheet');
    dlg.classList.add('d4-settings-sheet', 'd4-mystic-sheet');
    dlg.append(header, card);
    backdrop.appendChild(dlg);
    root.appendChild(backdrop);
    return () => { for (const p of pickers.splice(0)) p.dispose(); backdrop.remove(); };
  }

  const top = el('div', 'd4-settings-top'); // NAV-R9 no Back: the dock is the way out; the empty row keeps the header clear of the pill row

  const screen = el('div', 'd4-screen d4-settings d4-backdrop-pattern');
  screen.append(top, titleEl, card);
  const disposeBackdrop = mountMysticBackdrop(screen);
  root.appendChild(screen);
  const cancelStagger = staggerEnter(screen, { clock });

  return () => {
    for (const p of pickers.splice(0)) p.dispose();
    cancelStagger();
    disposeBackdrop();
    screen.remove();
  };
};
