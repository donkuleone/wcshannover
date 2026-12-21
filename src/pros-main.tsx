import { render } from 'preact';
import './styles/main.css';
import { ProsPage } from './pages/ProsPage';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<ProsPage />, root);
}
