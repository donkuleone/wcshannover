import { render } from 'preact';
import './styles/main.css';
import { NetzwerkPage } from './pages/NetzwerkPage';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<NetzwerkPage />, root);
}
