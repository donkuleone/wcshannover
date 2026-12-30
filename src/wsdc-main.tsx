import { render } from 'preact';
import { ACTIVE_BRAND } from './brands/index.ts';
import { getCurrentPublicLocale } from './lib/i18n.ts';
import { getWsdcDefaultScopeForBrand } from './lib/plannerFilter.ts';
import './styles/main.css';
import { PlannerPage } from './pages/PlannerPage.tsx';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = '';
  render(
    <PlannerPage
      initialView="timeline"
      showWsdcInsightsLink={ACTIVE_BRAND.id === 'sugarpush'}
      defaultFilter={{
        regionalScope: 'off',
        proScope: 'off',
        wsdcScope: getWsdcDefaultScopeForBrand(ACTIVE_BRAND.id, getCurrentPublicLocale()),
      }}
    />,
    root,
  );
}
