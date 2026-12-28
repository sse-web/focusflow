import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'pickups', kind: 'app', name: 'Phone Use', icon: 'phone-portrait',
  order: 70, category: 'focus',
  optionsSchema: [{ key: 'hourlyChart', label: 'Show pickups by hour', type: 'boolean', default: true }],
  slots: { 'analytics.cards': view(() => require('../slots/Home').PickupsCard) },
  page: view(() => require('../../extras/Tools').PickupsSheet),
});
