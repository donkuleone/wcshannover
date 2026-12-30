import { render } from 'preact';
import './styles/main.css';
import { WsdcProgressionPage } from './pages/WsdcProgressionPage.tsx';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<WsdcProgressionPage />, root);
}
