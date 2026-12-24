import { render } from 'preact';
import './styles/main.css';
import { WorldMapPage } from './pages/WorldMapPage.tsx';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<WorldMapPage />, root);
}
