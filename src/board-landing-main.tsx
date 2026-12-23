import { render } from 'preact';
import './styles/main.css';
import { BoardLandingPage } from './pages/BoardLandingPage';
import { normalizeBoardLandingPreset } from './lib/boardLanding';

const root = document.getElementById('app');
if (root) {
  const preset = normalizeBoardLandingPreset(root.getAttribute('data-board-preset'));
  root.innerHTML = '';
  render(<BoardLandingPage preset={preset} />, root);
}
