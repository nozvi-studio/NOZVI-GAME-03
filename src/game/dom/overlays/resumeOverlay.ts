// ONB-R11 back in the first run: the whole screen is one button, its words stand under the board, which stays visible (owner 2026-12-31).
// Pure: no Phaser.
import { boardRect } from '../../hud/d3HudLayout';
import { t } from '../../text';
import { el } from '../screens/screenParts';

const FALLBACK_H = 640;

export function renderResume(root: HTMLElement, onTap: () => void): () => void {
  const button = el('button', 'd4-resume', { type: 'button', 'data-qa': 'resume-tap' });
  const label = el('span', 'd4-resume-label');
  label.textContent = t('marble.reveal.continue');
  button.appendChild(label);
  button.addEventListener('click', onTap);
  root.appendChild(button);
  const board = boardRect(button.offsetHeight || FALLBACK_H); // the overlays are laid out in the same 360 px wide units
  button.style.setProperty('--resume-top', `${board.y + board.size}px`);
  button.focus(); // Enter / Space press it
  return () => button.remove();
}
