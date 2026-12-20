import type { Metadata } from 'next';
import type { ReactNode } from 'react';
// Fonts ship with the site: no request to a font CDN, and the page can't hang waiting for one.
import '@fontsource-variable/hanken-grotesk';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Codecram — turn a local folder into one LLM-ready file',
  description: 'Pick a folder, choose what to include, and copy a single digest for Claude or GPT. Your files are read in the browser and never uploaded.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
