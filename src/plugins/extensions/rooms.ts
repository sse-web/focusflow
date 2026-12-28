import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'rooms', kind: 'app', name: 'Study Room & Leaderboard', icon: 'people', order: 10, category: 'study',
  slots: { 'home.quickActions': view(() => require('../slots/Home').FriendsCard) },
  page: view(() => require('../../components/SocialSheet').default),
  hooks: {
    onMount: () => {
      const social = require('../../social').startSocial();
      const live = require('../../socialSocket').startSocialSocket();
      return () => { live(); social(); }; // switching off disconnects at once
    },
  },
});
