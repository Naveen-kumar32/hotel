/**
 * Runs an APPROVED batch of Higgsfield generations, downloads the results as
 * web JPGs (+ a 1600 px variant) and points the matching assets in
 * project.json at the new files.
 *
 *   node scripts/hf-generate.mjs assets-src/batch-1-day.json [--recover=<key>=<jobId>] [--project=<path>]
 *
 * SPENDS CREDITS. Run only after approving the batch (prompts, model,
 * resolution and cost are in the batch file).
 *
 * Batch item: { key, assetId, prompt, refs: [uploadOrJobId | "$job:<key>"], out,
 *               model?, resolution?, aspect?, allowReframe? }
 *  - "$job:<key>" references the job id of an earlier logged generation (night
 *    views are edits of their day view, so the composition stays identical).
 *  - Safe to re-run: items already generated (output file + log entry) are skipped.
 *  - A paid job id is logged BEFORE downloading, so a failed download can be
 *    recovered with --recover=<key>=<jobId> without paying again.
 *  - Assets that carry hotspot geometry (the exterior, floor plans) are not
 *    repointed to an image of a different aspect unless allowReframe is set.
 */
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const logFile = resolve(root, 'assets-src/generation-log.json');
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const projectFile = resolve(root, arg('project') || 'public/data/projects/elysian/project.json');

const batchFile = process.argv[2];
if (!batchFile || batchFile.startsWith('--')) {
  console.error('Usage: node scripts/hf-generate.mjs <batch.json> [--recover=<key>=<jobId>]');
  process.exit(1);
}
const batch = JSON.parse(readFileSync(batchFile, 'utf8'));
const log = existsSync(logFile) ? JSON.parse(readFileSync(logFile, 'utf8')) : [];
const saveLog = () => writeFileSync(logFile, JSON.stringify(log, null, 2));
const recover = Object.fromEntries(process.argv.filter((a) => a.startsWith('--recover=')).map((a) => a.slice(10).split('=')));

const resolveRef = (ref) => {
  if (!ref.startsWith('$job:')) return ref;
  const hit = [...log].reverse().find((e) => e.key === ref.slice(5) && e.jobId);
  if (!hit) throw new Error(`Reference ${ref} not found in the generation log — run its batch first`);
  return hit.jobId;
};

// `--wait --json` prints several JSON documents (created, then finished): take the last with a result
function lastJob(stdout = '') {
  const docs = [];
  let depth = 0, start = -1, inStr = false, esc = false;
  for (let i = 0; i < stdout.length; i++) {
    const c = stdout[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{') { if (depth++ === 0) start = i; }
    else if (c === '}' && --depth === 0) {
      try { docs.push(JSON.parse(stdout.slice(start, i + 1))); } catch { /* ignore partial output */ }
    }
  }
  const jobs = docs.map((d) => d.job || d);
  return jobs.reverse().find((j) => j.result_url || j.results?.length) || jobs.find((j) => j.id) || null;
}
const resultUrl = (j) => j?.result_url || j?.results?.[0]?.url || j?.result?.url;

async function size(file) {
  const { stdout } = await run('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file]);
  const [w, h] = [...stdout.matchAll(/pixel(?:Width|Height): (\d+)/g)].map((m) => Number(m[1]));
  return { w, h };
}

async function generate(item) {
  const model = item.model || 'nano_banana_pro';
  const out = resolve(root, item.out);

  let job;
  if (recover[item.key]) {
    const { stdout } = await run('higgsfield', ['generate', 'get', recover[item.key], '--json'], { maxBuffer: 1 << 24 });
    job = lastJob(stdout);
  } else {
    const args = ['generate', 'create', model, '--prompt', item.prompt, '--wait', '--wait-timeout', '15m', '--json'];
    // A custom pixel size (e.g. 4096x2048 for 360° panoramas) replaces resolution/aspect
    if (item.size) args.push('--size', item.size, '--resolution', item.resolution || '4k', '--quality', item.quality || 'high');
    else args.push('--resolution', item.resolution || '2k', '--aspect_ratio', item.aspect || '16:9');
    for (const ref of item.refs || []) args.push('--image', resolveRef(ref));
    try {
      const { stdout } = await run('higgsfield', args, { maxBuffer: 1 << 24 });
      job = lastJob(stdout);
    } catch (err) {
      job = lastJob(err.stdout);
      if (job?.id) console.error(`  job ${job.id} may have been charged — recover with --recover=${item.key}=${job.id}`);
      throw err;
    }
  }
  const url = resultUrl(job);
  if (!url) throw new Error(`no result URL (job ${job?.id ?? 'unknown'})`);

  // Log the paid job before anything else can fail
  const entry = { key: item.key, assetId: item.assetId, model, prompt: item.prompt, refs: item.refs, jobId: job.id, resultUrl: url, out: item.out, status: 'pending-download' };
  log.push(entry);
  saveLog();

  mkdirSync(dirname(out), { recursive: true });
  const tmp = `${out}.download.png`;
  try {
    await run('curl', ['-sSfL', '-o', tmp, url]);
    await run('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '86', tmp, '--out', out]);
    const small = out.replace(/\.jpg$/, '-1600.jpg');
    await run('sips', ['-Z', '1600', '-s', 'format', 'jpeg', '-s', 'formatOptions', '80', out, '--out', small]);
    Object.assign(entry, await size(out), { small: item.out.replace(/\.jpg$/, '-1600.jpg'), smallW: (await size(small)).w, status: 'done', at: new Date().toISOString() });
  } finally {
    rmSync(tmp, { force: true });
    saveLog();
  }
  console.log(`✓ ${item.key} → ${item.out} (${entry.w}×${entry.h}, job ${job.id})`);
  return entry;
}

function repoint(e, item) {
  if (!existsSync(projectFile) || !e.assetId) return;
  const project = JSON.parse(readFileSync(projectFile, 'utf8'));
  const asset = project.assets[e.assetId];
  if (!asset) return console.warn(`  asset ${e.assetId} not in project — skipped repoint`);

  const geometryAssets = new Set([project.building?.elevation?.asset, ...Object.values(project.plates || {}).map((pl) => pl.asset)]);
  const aspectChanged = asset.w && Math.abs(asset.w / asset.h - e.w / e.h) > 0.005 * (asset.w / asset.h);
  if (geometryAssets.has(e.assetId) && aspectChanged && !item.allowReframe) {
    return console.warn(`  ${e.assetId} carries hotspot geometry and the new image has a different aspect — not repointed (set allowReframe to force, then recalibrate)`);
  }
  if (asset.window && aspectChanged) {
    delete asset.window;
    console.warn(`  ${e.assetId}: window rect removed — set it again for the new image`);
  }
  delete asset.master;
  asset.src = e.out.replace(/^public\/images\//, '');
  asset.w = e.w;
  asset.h = e.h;
  asset.variants = [{ src: e.small.replace(/^public\/images\//, ''), w: e.smallW }, { src: asset.src, w: e.w }];
  asset.status = 'final';
  asset.generated = { model: e.model, jobId: e.jobId };
  if (geometryAssets.has(e.assetId)) asset.status = aspectChanged ? 'needs-calibration' : 'final';
  project.revision += 1;
  writeFileSync(projectFile, JSON.stringify(project, null, 2) + '\n');
}

for (const item of batch) {
  const out = resolve(root, item.out);
  const prior = [...log].reverse().find((e) => e.key === item.key && e.out === item.out && e.status !== 'pending-download');
  if (existsSync(out)) {
    if (prior) {
      console.log(`· ${item.key} already generated — skipped`);
      continue;
    }
    console.error(`✗ ${item.key}: ${item.out} exists but is not in the generation log — refusing to overwrite`);
    process.exitCode = 1;
    break;
  }
  try {
    const entry = await generate(item);
    repoint(entry, item);
  } catch (err) {
    console.error(`✗ ${item.key}: ${(err.stderr || err.stdout || '').trim().split('\n').slice(-3).join(' | ') || err.message.split('\n')[0].slice(0, 200)}`);
    process.exitCode = 1;
    break; // stop before spending more credits
  }
}
