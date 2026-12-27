// One app, two editions. FOCUSFLOW_EDITION=full builds Full; anything else builds Lite.
module.exports = ({ config }) => {
  const full = process.env.FOCUSFLOW_EDITION === 'full';
  return {
    ...config,
    name: full ? 'FocusFlow' : 'FocusFlow Lite',
    android: { ...config.android, package: `sse.world.focusflow.${full ? 'full' : 'lite'}` },
  };
};
