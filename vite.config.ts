import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Two builds make one release, dist/: `vite build` writes assets/study.{js,css} for the browser, and
// `vite build --ssr src/cli.ts` writes study.mjs, which needs Node and nothing else.
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  define: isSsrBuild ? { 'process.env.NODE_ENV': '"production"' } : {},
  ssr: { noExternal: true },
  build: isSsrBuild
    ? {
        ssr: true,
        outDir: 'dist',
        emptyOutDir: false,
        target: 'node22',
        rolldownOptions: { output: { entryFileNames: 'study.mjs' } },
      }
    : {
        outDir: 'dist',
        emptyOutDir: true,
        target: 'es2022',
        cssCodeSplit: false,
        modulePreload: false,
        // One classic script, so that the site also works from a disk, without a server.
        rolldownOptions: {
          input: 'src/app/main.tsx',
          output: {
            format: 'iife',
            entryFileNames: 'assets/study.js',
            assetFileNames: 'assets/study[extname]',
          },
        },
      },
  test: { environment: 'jsdom', include: ['tests/**/*.test.{ts,tsx}'] },
}));
