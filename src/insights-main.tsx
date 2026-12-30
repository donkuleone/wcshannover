import { render } from 'preact';
import './styles/main.css';
import { InsightsHubPage } from './pages/InsightsHubPage.tsx';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<InsightsHubPage />, root);
}
