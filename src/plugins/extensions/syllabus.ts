import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'syllabus', kind: 'app', name: 'Syllabus Tracker', icon: 'list', order: 50,
  slots: { 'home.cards': view(() => require('../slots/Home').SyllabusCard) },
  page: view(() => require('../../extras/Study').SyllabusSheet),
});
