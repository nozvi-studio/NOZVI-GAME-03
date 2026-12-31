// ONB-R11 back in the first run: the whole screen is one button, the board stays visible. Pure: no Phaser.
import { t } from '../../text';
import { el } from '../screens/screenParts';

export function renderResume(root: HTMLElement, onTap: () => void): () => void {
  const button = el('button', 'd4-resume', { type: 'button', 'data-qa': 'resume-tap' });
  const label = el('span', 'd4-resume-label');
  label.textContent = t('marble.reveal.continue');
  button.appendChild(label);
  button.addEventListener('click', onTap);
  root.appendChild(button);
  button.focus(); // Enter / Space press it
  return () => button.remove();
}
