import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function spotifyDevFunction(): Plugin {
  return {
    name: 'spotify-dev-function',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ?? '';
        if (!url.startsWith('/.netlify/functions/spotify')) {
          next();
          return;
        }

        try {
          const requestUrl = new URL(url, 'http://localhost');
          const mod = await server.ssrLoadModule('/netlify/functions/spotify.ts');
          const result = await mod.handler({
            queryStringParameters: {
              q: requestUrl.searchParams.get('q') ?? '',
            },
          });

          res.statusCode = result.statusCode ?? 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(result.body ?? '');
        } catch (error) {
          console.error('Spotify dev function failed:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Spotify function failed' }));
        }
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  if (env.VITE_SPOTIFY_CLIENT_ID) {
    process.env.VITE_SPOTIFY_CLIENT_ID = env.VITE_SPOTIFY_CLIENT_ID;
  }
  if (env.VITE_SPOTIFY_CLIENT_SECRET) {
    process.env.VITE_SPOTIFY_CLIENT_SECRET = env.VITE_SPOTIFY_CLIENT_SECRET;
  }

  return {
    plugins: [react(), spotifyDevFunction()],
    optimizeDeps: {
      exclude: ['lucide-react'],
    },
  };
});
