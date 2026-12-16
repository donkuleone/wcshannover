import { render } from 'preact';
import './styles/main.css';
import { VeranstalterPage } from './pages/VeranstalterPage';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<VeranstalterPage />, root);
}
