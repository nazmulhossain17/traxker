export {};

declare global {
  interface Window {
    electronAPI: {
      getSystemInfo: () => Promise<any>;
      getScreenshotStatus: () => Promise<any>;
      startScreenshots: (interval: number) => Promise<any>;
      stopScreenshots: () => Promise<any>;
      openScreenshotsFolder: () => Promise<void>;
      onRefreshSystemInfo: (callback: () => void) => void;
      onScreenshotCaptured: (callback: () => void) => void;
    };
  }
}
