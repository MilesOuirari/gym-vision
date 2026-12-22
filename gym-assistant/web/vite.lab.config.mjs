import base from './vite.config.ts'
export default { ...base, server: { port: 5180, strictPort: true, hmr: false } }
