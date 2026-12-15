import { render } from 'preact';
import './styles/main.css';
import { BpmPage } from './pages/BpmPage';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<BpmPage />, root);
}
