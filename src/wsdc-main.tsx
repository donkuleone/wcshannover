import { render } from 'preact';
import './styles/main.css';
import { PlannerPage } from './pages/PlannerPage.tsx';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(
    <PlannerPage
      initialView="timeline"
      defaultFilter={{ includeRegional: false, includePro: false, wsdcScope: 'dach' }}
    />,
    root,
  );
}
