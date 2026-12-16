import './styles/main.css';
import { render } from 'preact';
import { WsdcTimelinePage } from './pages/WsdcTimelinePage.tsx';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<WsdcTimelinePage />, root);
}
