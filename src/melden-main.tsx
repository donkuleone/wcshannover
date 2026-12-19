import { render } from 'preact';
import './styles/main.css';
import { MeldenPage } from './pages/MeldenPage';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<MeldenPage />, root);
}
