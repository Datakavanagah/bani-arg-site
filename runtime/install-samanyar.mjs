import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// npm can run root lifecycle hooks even when it only simulates installation.
if (/^(true|1)$/i.test(process.env.npm_config_dry_run || '')) {
  console.log('[Samanyar] npm dry-run: skipping installation and build.');
} else {
  const cwd = fileURLToPath(new URL('../samanyar/', import.meta.url));
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error('Run via npm run postinstall');
  for (const args of [
    ['ci', '--legacy-peer-deps', '--ignore-scripts', '--include=dev', '--include=optional', '--no-audit', '--no-fund', '--no-long', '--loglevel=error'],
    ['run', 'build', '--', '--logLevel', 'warn'],
  ]) {
    console.log('[Samanyar] ' + args[0] + ' ' + process.version + ' ' + process.platform);
    const result = spawnSync(process.execPath, [npm, ...args], { cwd, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) {
      console.error('[Samanyar] ' + args[0] + ' failed: ' + (result.signal ?? result.status));
      process.exit(result.status ?? 1);
    }
  }
  console.log('[Samanyar] build complete');
}
