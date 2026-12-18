import { render } from 'preact';
import './styles/main.css';
import { AdminPage } from './pages/AdminPage';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<AdminPage />, root);
}
