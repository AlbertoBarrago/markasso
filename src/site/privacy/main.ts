import '../../styles/base.css';
import '../../styles/theme.css';
import '../shared/site.css';
import { readStorage } from '../../io/safe_storage';
import { initSiteFx } from '../shared/site_fx';

/**
 * The /privacy page. Unlike /cloud and /agents its copy is not translated:
 * a legal text stays in the one language it was reviewed in.
 */
const media = window.matchMedia('(prefers-color-scheme: light)');
// Device appearance when browser storage is unavailable.
const theme = readStorage('markasso-theme');
function applyTheme(): void {
  const light = theme === 'light' || (theme !== 'dark' && media.matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
}
applyTheme();
media.addEventListener('change', applyTheme);

initSiteFx();
