import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'revision', kind: 'app', name: 'Revision', icon: 'school', order: 40, category: 'study',
  slots: { 'home.cards': view(() => require('../slots/Home').RevisionCard), 'task.actions': view(() => require('../slots/Home').AddToRevision) },
  page: view(() => require('../../extras/Study').RevisionSheet),
});
