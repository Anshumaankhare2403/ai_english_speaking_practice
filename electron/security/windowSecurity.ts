import type { BrowserWindow, Session } from 'electron';

export function isAllowedNavigationUrl(rawUrl: string, devOrigin: string | null): boolean {
  if (!rawUrl) return false;
  if (rawUrl.startsWith('file://')) {
    return true;
  }
  if (devOrigin && rawUrl.startsWith(devOrigin)) {
    return true;
  }
  return false;
}

export function applyWindowSecurity(
  win: BrowserWindow,
  session: Session,
  devOrigin: string | null
): void {
  // Restrict new window openings (no arbitrary external popups inside Electron)
  win.webContents.setWindowOpenHandler(() => {
    return { action: 'deny' };
  });

  // Restrict navigation away from the local Vite dev origin or packaged file:// bundle
  win.webContents.on('will-navigate', (event, navigationUrl) => {
    if (!isAllowedNavigationUrl(navigationUrl, devOrigin)) {
      event.preventDefault();
    }
  });

  // Only allow microphone permission for our local app origin
  session.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    if (permission === 'media' || (permission as string) === 'audioCapture') {
      const origin = details.requestingUrl || '';
      if (origin.startsWith('file://') || (devOrigin && origin.startsWith(devOrigin))) {
        callback(true);
        return;
      }
    }
    callback(false);
  });

  session.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
    if (permission === 'media' || (permission as string) === 'audioCapture') {
      if (
        requestingOrigin.startsWith('file://') ||
        (devOrigin && requestingOrigin.startsWith(devOrigin))
      ) {
        return true;
      }
    }
    return false;
  });
}
