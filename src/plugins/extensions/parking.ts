import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'parking', kind: 'app', name: 'Parking Lot', icon: 'bookmark', order: 40,
  slots: { 'focus.active': view(() => require('../slots/Focus').ParkingChip) },
  page: view(() => require('../../extras/Study').ParkingSheet),
});
