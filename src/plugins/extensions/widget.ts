import { definePlugin } from '../engine';

export default definePlugin({
  id: 'widget', kind: 'app', name: 'Home Widget', icon: 'add-circle', order: 110, category: 'system',
  openLabel: 'hub.widgetAdd',
  onOpen: () => { if (!require('../../../modules/focus-guard').FocusGuard.pinWidget()) require('../../ui').useUi.getState().openPage('plugins'); },
});
