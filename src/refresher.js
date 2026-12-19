export const createRefresher = (run, onBusyChange = () => {}) => {
  let running = null;
  let pending = false;

  const runSafely = async () => {
    try {
      await run();
    } catch (error) {
      console.error('Lead-Status refresh failed', error);
    }
  };

  const loop = async () => {
    onBusyChange(true);
    try {
      do {
        pending = false;
        await runSafely();
      } while (pending);
    } finally {
      running = null;
      onBusyChange(false);
    }
  };

  return () => {
    if (running) {
      pending = true;
      return running;
    }
    running = loop();
    return running;
  };
};
