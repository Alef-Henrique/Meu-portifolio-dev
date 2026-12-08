// Usado apenas no build (scripts/prerender.mjs) para gerar o HTML estático da página,
// permitindo que buscadores e redes sociais leiam o conteúdo sem executar JavaScript.
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';

export function render(): string {
  return renderToString(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
