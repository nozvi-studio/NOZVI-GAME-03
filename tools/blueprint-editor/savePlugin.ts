/// <reference types="node" />
// BPE-R7/R8 dev-only Vite middleware for the blueprint editor: POST /__blueprints writes config/terrain.json, GET /__lan lists LAN IPv4s.
import { writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import type { Plugin } from 'vite';
import { formatTerrain, rawFromJson } from './model';

export function blueprintEditorPlugin(file = 'config/terrain.json'): Plugin {
  return {
    name: 'blueprint-editor', apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__blueprints', (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; res.end('POST only'); return; }
        let body = '';
        req.on('data', (c: Buffer) => { body += c.toString('utf8'); });
        req.on('end', () => {
          try { writeFileSync(file, formatTerrain(rawFromJson(JSON.parse(body)))); res.end('saved'); }
          catch (e) { res.statusCode = 400; res.end(String(e instanceof Error ? e.message : e)); }
        });
      });
      server.middlewares.use('/__lan', (_req, res) => {
        const ips = Object.values(networkInterfaces()).flat().filter(a => a && a.family === 'IPv4' && !a.internal).map(a => a!.address);
        res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(ips));
      });
    },
  };
}
