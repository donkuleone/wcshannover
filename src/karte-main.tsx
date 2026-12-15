import { render } from 'preact';
import './styles/main.css';
import { KartePage } from './pages/KartePage';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<KartePage />, root);
}
