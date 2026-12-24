const appJson = require('./app.json');

module.exports = () => {
  const isFull = process.env.FOCUSFLOW_EDITION === 'full';
  return {
    ...appJson.expo,
    name: isFull ? 'FocusFlow' : 'FocusFlow Lite',
    android: {
      ...appJson.expo.android,
      package: isFull ? 'sse.world.focusflow.full' : 'sse.world.focusflow.lite',
    },
  };
};
