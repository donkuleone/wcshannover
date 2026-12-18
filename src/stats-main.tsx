import { render } from 'preact';
import './styles/main.css';
import { StatsPage } from './pages/StatsPage';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<StatsPage />, root);
}
