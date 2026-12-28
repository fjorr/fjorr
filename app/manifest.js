export default function manifest() {
  return {
    name: 'Fjorr',
    short_name: 'Fjorr',
    description: 'Short films of the world’s greatest stories.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0B0B0C',
    theme_color: '#0B0B0C',
    icons: [
      { src: '/icon.png', sizes: '192x192', type: 'image/png' },
      {
        src: '/favicon.ico',
        sizes: 'any',
        type: 'image/x-icon',
      },
    ],
  };
}