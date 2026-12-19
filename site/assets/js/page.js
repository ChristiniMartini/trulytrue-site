import { loadSite, loadMode, chrome } from './common.js';
{ const [site, mode] = await Promise.all([loadSite(), loadMode()]); chrome(site, mode, { home: false }); }
