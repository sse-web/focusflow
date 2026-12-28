import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'wallpaper', kind: 'app', name: 'Exam Wallpaper', icon: 'image', 
  order: 90, category: 'study',
  slots: { 'exams.actions': view(() => require('../slots/Home').ExamWallpaperButton) },
  page: view(() => require('../../components/WallpaperPage').default),
});
