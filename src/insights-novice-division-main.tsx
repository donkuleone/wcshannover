import { render } from 'preact';
import './styles/main.css';
import { NoviceDivisionPage } from './pages/NoviceDivisionPage.tsx';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<NoviceDivisionPage />, root);
}
