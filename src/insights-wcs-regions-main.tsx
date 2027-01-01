import { render } from 'preact';
import './styles/main.css';
import { WcsRegionsPage } from './pages/WcsRegionsPage.tsx';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<WcsRegionsPage />, root);
}
