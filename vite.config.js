import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'url'

export default defineConfig({
    server: {
        port: 5173,
        open: true,
    },
    preview: {
        port: 5174,
    },
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        },
    },
    build: {
        outDir: 'dist',
        sourcemap: true,
    },
})
