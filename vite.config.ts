import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'
import vuePugPlugin from 'vue-pug-plugin'
import { resolve } from 'path'

export default defineConfig({
  plugins: [
    vue({ template: { preprocessOptions: { plugins: [vuePugPlugin] } } }),
    vuetify({ autoImport: true })
  ],
  resolve: {
    alias: {
      '@frontend': resolve(__dirname, 'src/frontend'),
      '@backend': resolve(__dirname, 'src/backend'),
      '@shared': resolve(__dirname, 'src/shared')
    }
  },
  build: { outDir: 'dist', emptyOutDir: true },
  server: { host: true }
})
