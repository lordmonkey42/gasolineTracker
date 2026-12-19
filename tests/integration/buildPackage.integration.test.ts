import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';

const rootDir = process.cwd();
const distHtmlPath = path.join(rootDir, 'dist', 'index.html');
const zipPath = path.join(rootDir, 'release', 'GasolineTracker_MVP.zip');

describe('Static Single-File Build & ZIP Package Integration Test (IT-09)', () => {
  it('IT-09: verifies dist/index.html is fully self-contained (offline & file:// safe) and ZIP contains required files', async () => {
    expect(fs.existsSync(distHtmlPath)).toBe(true);
    const html = fs.readFileSync(distHtmlPath, 'utf-8');

    // Must not depend on external CDN scripts/stylesheets or external un-inlined module scripts
    expect(html).not.toMatch(/<script[^>]+src=["']https?:\/\//i);
    expect(html).not.toMatch(/<link[^>]+href=["']https?:\/\//i);
    expect(html).not.toMatch(/<script[^>]+type=["']module["'][^>]+src=/i);

    // Must contain inlined script & style content and root mount point
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('<style');
    expect(html).toContain('<script');

    // Verify ZIP archive exists and unzips cleanly with expected entries
    expect(fs.existsSync(zipPath)).toBe(true);
    const zipBuffer = fs.readFileSync(zipPath);
    const zip = await JSZip.loadAsync(zipBuffer);

    const indexFile = zip.file('GasolineTracker_MVP/index.html');
    const readmeFile = zip.file('GasolineTracker_MVP/使用說明.txt');
    expect(indexFile).not.toBeNull();
    expect(readmeFile).not.toBeNull();

    const readmeText = await readmeFile!.async('string');
    expect(readmeText).toContain('index.html');
    expect(readmeText).toContain('Ctrl + V');
  });
});
