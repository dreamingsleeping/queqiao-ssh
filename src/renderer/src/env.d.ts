/// <reference types="vite/client" />
import type { QueQiaoApi } from '@shared/types'
declare global { interface Window { queqiao: QueQiaoApi } }
export {}
