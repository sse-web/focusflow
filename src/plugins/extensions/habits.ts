import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'habits', kind: 'app', name: 'Daily Routine', icon: 'checkbox', order: 30, category: 'study',
  slots: { 'home.cards': view(() => require('../slots/Home').HabitsCard), 'report.sections': view(() => require('../slots/Home').HabitsReport) },
  page: view(() => require('../../extras/Study').HabitsSheet),
});
