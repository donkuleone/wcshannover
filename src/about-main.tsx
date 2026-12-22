import { render } from 'preact';
import './styles/main.css';
import { AboutPage } from './pages/AboutPage';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<AboutPage />, root);
}
