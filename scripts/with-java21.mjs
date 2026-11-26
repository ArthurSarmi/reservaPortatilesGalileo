/**
 * Ejecuta Firebase CLI asegurando Java 21+ en PATH cuando el sistema tiene un Java anterior.
 * En entornos donde `java` ya es >= 21 (p. ej. Docker o equipo personal) no modifica PATH.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, spawn } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function getJavaMajorVersion(javaBin = 'java') {
  const res = spawnSync(javaBin, ['-version'], { encoding: 'utf8' });
  const output = `${res.stdout || ''}\n${res.stderr || ''}`;
  const match = output.match(/version\s+"(\d+)(?:\.(\d+))?/);
  if (!match) return 0;
  const first = Number(match[1]);
  return first === 1 ? Number(match[2] || 0) : first;
}

function findPortableJava21Home() {
  if (process.env.JAVA_HOME_21 && fs.existsSync(process.env.JAVA_HOME_21)) {
    return process.env.JAVA_HOME_21;
  }
  const baseDir = 'E:\\SOFTWARE\\java21';
  if (process.platform === 'win32' && fs.existsSync(baseDir)) {
    const subdirs = fs.readdirSync(baseDir, { withFileTypes: true }).filter((d) => d.isDirectory());
    for (const dir of subdirs) {
      const candidate = path.join(baseDir, dir.name);
      if (fs.existsSync(path.join(candidate, 'bin', 'java.exe'))) {
        return candidate;
      }
    }
  }
  return null;
}

const env = { ...process.env };
if (getJavaMajorVersion() < 21) {
  const java21Home = findPortableJava21Home();
  if (java21Home) {
    env.JAVA_HOME = java21Home;
    env.PATH = `${path.join(java21Home, 'bin')}${path.delimiter}${env.PATH || ''}`;
  }
}

const firebaseBin = path.resolve(
  __dirname,
  '..',
  'node_modules',
  'firebase-tools',
  'lib',
  'bin',
  'firebase.js'
);

const args = process.argv.slice(2);
const child = spawn(process.execPath, [firebaseBin, ...args], {
  stdio: 'inherit',
  env
});

child.on('exit', (code) => {
  process.exit(code ?? 1);
});
