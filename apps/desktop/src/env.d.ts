/// <reference types="vite/client" />

import type { DesktopApi } from '../electron/shared/ipc'

declare global {
  interface Window {
    aura: DesktopApi
  }
}

export {}
