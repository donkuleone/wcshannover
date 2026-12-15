import { render } from 'preact';
import './styles/main.css';
import { KalenderPage } from './pages/KalenderPage';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<KalenderPage />, root);
}
