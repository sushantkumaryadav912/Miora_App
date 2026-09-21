import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    resolve: {
      extensions: [
        '.web.tsx',
        '.web.ts',
        '.web.jsx',
        '.web.js',
        '.tsx',
        '.ts',
        '.jsx',
        '.js',
        '.mjs',
        '.json',
      ],
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        'react-native': 'react-native-web',
      },
    },
    define: {
      'process.env.EXPO_PUBLIC_FIREBASE_API_KEY': JSON.stringify(env.EXPO_PUBLIC_FIREBASE_API_KEY || ''),
      'process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN': JSON.stringify(env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || ''),
      'process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID': JSON.stringify(env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || ''),
      'process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET': JSON.stringify(env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || ''),
      'process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID': JSON.stringify(env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || ''),
      'process.env.EXPO_PUBLIC_FIREBASE_APP_ID': JSON.stringify(env.EXPO_PUBLIC_FIREBASE_APP_ID || ''),
    },
    optimizeDeps: {
      exclude: ['lucide-react'],
    },
  };
});
