import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const rootDir = process.cwd();
const distHtmlPath = path.join(rootDir, 'dist', 'index.html');
const zipPath = path.join(rootDir, 'release', 'GasolineTracker_MVP.zip');

describe('Static Single-File Build & ZIP Package Integration Test (IT-09)', () => {
  it('IT-09: verifies dist/index.html is classic file:// safe, runs without IndexedDB, and ZIP contains required files', async () => {
    expect(fs.existsSync(distHtmlPath)).toBe(true);
    const html = fs.readFileSync(distHtmlPath, 'utf-8');

    // Must not depend on external CDN scripts/stylesheets or module/crossorigin script attributes
    expect(html).not.toMatch(/<script[^>]+src=["']https?:\/\//i);
    expect(html).not.toMatch(/<link[^>]+href=["']https?:\/\//i);
    expect(html).not.toMatch(/<script[^>]+type=["']module["']/i);
    expect(html).not.toMatch(/<script[^>]+crossorigin/i);

    // Must contain inlined script & style content and root mount point
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('<style');
    expect(html).toContain('<script>');

    // Execute built dist/index.html directly under file:// WITHOUT indexedDB (simulating Firefox/Safari file://)
    const runtimeErrors: string[] = [];
    const dom = new JSDOM(html, {
      url: 'file:///tmp/GasolineTracker_MVP/index.html',
      runScripts: 'dangerously',
      pretendToBeVisual: true
    });
    dom.window.addEventListener('error', (e: ErrorEvent) => {
      runtimeErrors.push(String(e.error?.message || e.message));
    });
    dom.window.addEventListener('unhandledrejection', (e: PromiseRejectionEvent) => {
      runtimeErrors.push(String(e.reason));
    });

    await new Promise((r) => setTimeout(r, 400));
    const renderedText = dom.window.document.getElementById('root')?.textContent || '';
    expect(runtimeErrors).toEqual([]);
    expect(renderedText).toContain('MileLog 業務里程紀錄');
    expect(renderedText).toContain('登記外出行程');
    dom.window.close();

    // Verify ZIP archive exists and unzips cleanly with expected entries
    expect(fs.existsSync(zipPath)).toBe(true);
    const zipBuffer = fs.readFileSync(zipPath);
    const zip = await JSZip.loadAsync(zipBuffer);

    const indexFile = zip.file('GasolineTracker_MVP/index.html');
    const readmeFile = zip.file('GasolineTracker_MVP/使用說明.txt');
    const manualFile = zip.file('GasolineTracker_MVP/操作手冊.html');
    expect(indexFile).not.toBeNull();
    expect(readmeFile).not.toBeNull();
    expect(manualFile).not.toBeNull();

    const readmeText = await readmeFile!.async('string');
    expect(readmeText).toContain('index.html');
    expect(readmeText).toContain('Ctrl + V');
    expect(readmeText).toContain('操作手冊.html');

    const manualText = await manualFile!.async('string');
    expect(manualText).toContain('MileLog 業務外出交通里程紀錄工具 — 操作手冊');
    expect(manualText).toContain('支援版本');
    expect(manualText).toContain('Change Note');
    expect(manualText).toContain('data:image/png;base64,');
    expect(manualText).not.toMatch(/<script[^>]+src=["']https?:\/\//i);
    expect(manualText).not.toMatch(/<link[^>]+href=["']https?:\/\//i);
  });
});
