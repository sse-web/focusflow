import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'pickups', kind: 'app', name: 'Phone Use', icon: 'phone-portrait', order: 70,
  slots: { 'analytics.cards': view(() => require('../slots/Home').PickupsCard) },
  page: view(() => require('../../extras/Tools').PickupsSheet),
});
