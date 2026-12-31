import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  const getEnvVar = (key: string): string => {
    return env[key] || process.env[key] || '';
  };

  const firebaseEnvVars = {
    EXPO_PUBLIC_FIREBASE_API_KEY: getEnvVar('EXPO_PUBLIC_FIREBASE_API_KEY'),
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: getEnvVar('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN'),
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: getEnvVar('EXPO_PUBLIC_FIREBASE_PROJECT_ID'),
    EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: getEnvVar('EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET'),
    EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: getEnvVar('EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID'),
    EXPO_PUBLIC_FIREBASE_APP_ID: getEnvVar('EXPO_PUBLIC_FIREBASE_APP_ID'),
    EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME: getEnvVar('EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME'),
    EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET: getEnvVar('EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET'),
    EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: getEnvVar('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID'),
    EXPO_PUBLIC_GITHUB_CLIENT_ID: getEnvVar('EXPO_PUBLIC_GITHUB_CLIENT_ID'),
  };

  return {
    plugins: [react()],
    envPrefix: ['VITE_', 'EXPO_PUBLIC_'],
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
        '@react-native/assets-registry/registry': fileURLToPath(
          new URL('./src/lib/assets-registry.web.ts', import.meta.url)
        ),
      },
    },
    define: {
      'process.env.NODE_ENV': JSON.stringify(mode === 'production' ? 'production' : 'development'),
      'process.env.EXPO_PUBLIC_FIREBASE_API_KEY': JSON.stringify(firebaseEnvVars.EXPO_PUBLIC_FIREBASE_API_KEY),
      'process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN': JSON.stringify(firebaseEnvVars.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN),
      'process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID': JSON.stringify(firebaseEnvVars.EXPO_PUBLIC_FIREBASE_PROJECT_ID),
      'process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET': JSON.stringify(firebaseEnvVars.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET),
      'process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID': JSON.stringify(firebaseEnvVars.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
      'process.env.EXPO_PUBLIC_FIREBASE_APP_ID': JSON.stringify(firebaseEnvVars.EXPO_PUBLIC_FIREBASE_APP_ID),
      'process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME': JSON.stringify(firebaseEnvVars.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME),
      'process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET': JSON.stringify(firebaseEnvVars.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET),
      'process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID': JSON.stringify(firebaseEnvVars.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID),
      'process.env.EXPO_PUBLIC_GITHUB_CLIENT_ID': JSON.stringify(firebaseEnvVars.EXPO_PUBLIC_GITHUB_CLIENT_ID),
      'process.env': JSON.stringify({
        NODE_ENV: mode === 'production' ? 'production' : 'development',
        ...firebaseEnvVars,
      }),
    },
    optimizeDeps: {
      exclude: ['lucide-react'],
    },
    build: {
      chunkSizeWarningLimit: 650,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/firebase')) return 'firebase';
            if (id.includes('node_modules/lucide-react')) return 'icons';
            if (id.includes('node_modules/react-native-web') || id.includes('node_modules/react-native-svg')) {
              return 'rn-web';
            }
            if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) {
              return 'react-vendor';
            }
            return undefined;
          },
        },
      },
    },
  };
});
