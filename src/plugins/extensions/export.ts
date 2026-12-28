import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'export', kind: 'app', name: 'Export', icon: 'download', order: 120, category: 'system',
  page: view(() => require('../../extras/Tools').ExportSheet),
});
