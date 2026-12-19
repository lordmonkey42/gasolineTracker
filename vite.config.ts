import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/**
 * Runs after vite-plugin-singlefile writes dist/index.html:
 * moves the inlined IIFE script from <head> to the end of <body> as a classic <script>
 * (no type="module", no crossorigin) so file:// double-click works in Chrome, Edge, Safari, and Firefox.
 */
function classicFileProtocolPlugin(): Plugin {
  return {
    name: 'classic-file-protocol-html',
    apply: 'build',
    closeBundle() {
      const htmlPath = path.resolve(process.cwd(), 'dist', 'index.html');
      if (!fs.existsSync(htmlPath)) return;
      const html = fs.readFileSync(htmlPath, 'utf-8');
      const openTagRegex = /<script\b[^>]*type=["']module["'][^>]*>/i;
      const openMatch = openTagRegex.exec(html);
      if (!openMatch) return;

      const scriptStart = openMatch.index;
      const codeStart = scriptStart + openMatch[0].length;
      const closeTag = '</script>';
      const scriptEnd = html.indexOf(closeTag, codeStart);
      if (scriptEnd === -1) return;

      const scriptCode = html.slice(codeStart, scriptEnd);
      const before = html.slice(0, scriptStart);
      const after = html.slice(scriptEnd + closeTag.length);
      const withoutHeadScript = before + after;

      const bodyCloseIdx = withoutHeadScript.lastIndexOf('</body>');
      if (bodyCloseIdx === -1) return;

      const updatedHtml =
        withoutHeadScript.slice(0, bodyCloseIdx) +
        `<script>${scriptCode}</script>\n  ` +
        withoutHeadScript.slice(bodyCloseIdx);

      fs.writeFileSync(htmlPath, updatedHtml, 'utf-8');
    }
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), classicFileProtocolPlugin()],
  base: './',
  build: {
    target: 'es2022',
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true
      }
    }
  }
});
