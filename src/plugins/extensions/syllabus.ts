import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'syllabus', kind: 'app', name: 'Syllabus Tracker', icon: 'list', 
  order: 50, category: 'study',
  optionsSchema: [{ key: 'targetExam', label: 'Exam shown first', type: 'choice', choices: ['JEE', 'NEET', 'NDA', 'CAT', 'Boards'], default: 'JEE' }],
  slots: { 'home.cards': view(() => require('../slots/Home').SyllabusCard) },
  page: view(() => require('../../extras/Study').SyllabusSheet),
});
