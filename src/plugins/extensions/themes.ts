import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'themes', kind: 'app', name: 'Themes', icon: 'color-palette', order: 130, category: 'system',
  slots: { 'settings.rows': view(() => require('../slots/Home').ThemeRow) },
  page: view(() => require('../../extras/Tools').ThemesSheet),
});
