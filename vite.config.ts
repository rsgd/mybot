import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
    resolve: {
        alias: {
            '@ts': fileURLToPath(new URL('./src/ts', import.meta.url)),
            '@styles': fileURLToPath(new URL('./src/styles', import.meta.url)),
        },
    },
    server: { port: 5175 },
    build: { outDir: 'dist', emptyOutDir: true },
});
