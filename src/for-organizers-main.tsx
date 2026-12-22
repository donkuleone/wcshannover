import { render } from 'preact';
import './styles/main.css';
import { ForOrganizersPage } from './pages/ForOrganizersPage';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(<ForOrganizersPage />, root);
}
