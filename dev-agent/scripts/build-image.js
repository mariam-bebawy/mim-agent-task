#!/usr/bin/env node
// Build a mimOE-compatible Docker-format image tar from build/bundle.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

const pkg = require('../package.json');
const NAME = pkg.name;
const VERSION = pkg.version;
const REPO_TAG = `${NAME}:${VERSION}`;
const BUILD_DIR = path.resolve(__dirname, '../build');
const IMAGE_DIR = path.resolve(BUILD_DIR, 'docker-image');
const BUNDLE = path.resolve(BUILD_DIR, 'bundle.js');

if (!fs.existsSync(BUNDLE)) {
  console.error('[build-image] build/bundle.js not found. Run npm run build first.');
  process.exit(1);
}

fs.rmSync(IMAGE_DIR, { recursive: true, force: true });
fs.mkdirSync(IMAGE_DIR, { recursive: true });

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const now = new Date().toISOString();

// Step 1: create layer.tar containing index.js (bundle.js → index.js)
const layerTarPath = path.join(IMAGE_DIR, '_layer.tar');
const layerStagingDir = path.join(IMAGE_DIR, '_layer_staging');
fs.mkdirSync(layerStagingDir, { recursive: true });
fs.copyFileSync(BUNDLE, path.join(layerStagingDir, 'index.js'));
execSync(`tar -cf "${layerTarPath}" -C "${layerStagingDir}" index.js`);
fs.rmSync(layerStagingDir, { recursive: true });

const layerBuf = fs.readFileSync(layerTarPath);
const LAYER_SHA = sha256(layerBuf);

// Step 2: build the layer directory
const layerDir = path.join(IMAGE_DIR, LAYER_SHA);
fs.mkdirSync(layerDir);
fs.copyFileSync(layerTarPath, path.join(layerDir, 'layer.tar'));
fs.unlinkSync(layerTarPath);
fs.writeFileSync(path.join(layerDir, 'VERSION'), '1.0');

const containerSha = crypto.randomBytes(32).toString('hex');
const layerJson = {
  id: LAYER_SHA,
  created: now,
  container: containerSha,
  container_config: {
    Hostname: containerSha,
    Domainname: '', User: '', AttachStdin: false, AttachStdout: false,
    AttachStderr: false, Tty: false, OpenStdin: false, StdinOnce: false,
    Env: ['PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin', 'NODE_ENV=production'],
    Cmd: ['/bin/sh', '-c', '#(nop) COPY index.js /app/'],
    ArgsEscaped: true, Image: '', Volumes: null, WorkingDir: '/app',
    Entrypoint: null, OnBuild: null,
    Labels: { 'mimik.runtime': 'javascript', 'mimik.version': VERSION, 'mimik.entry': 'index.js', 'mimik.type': 'sandbox' },
  },
  docker_version: '20.10.0',
  config: {
    Hostname: '', Domainname: '', User: '', AttachStdin: false, AttachStdout: false,
    AttachStderr: false, Tty: false, OpenStdin: false, StdinOnce: false,
    Env: ['PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin', 'NODE_ENV=production'],
    Cmd: ['node', 'index.js'],
    ArgsEscaped: true, Image: '', Volumes: null, WorkingDir: '/app',
    Entrypoint: null, OnBuild: null,
    Labels: { 'mimik.runtime': 'javascript', 'mimik.version': VERSION, 'mimik.entry': 'index.js', 'mimik.type': 'sandbox' },
  },
  architecture: 'amd64',
  os: 'linux',
};
fs.writeFileSync(path.join(layerDir, 'json'), JSON.stringify(layerJson));

// Step 3: config JSON
const configJson = {
  architecture: 'amd64',
  config: layerJson.config,
  container: containerSha,
  container_config: layerJson.container_config,
  created: now,
  docker_version: '20.10.0',
  history: [{ created: now, created_by: '/bin/sh -c #(nop) COPY index.js /app/', comment: 'mimik JavaScript runtime sandbox - built from scratch' }],
  os: 'linux',
  rootfs: { type: 'layers', diff_ids: [`sha256:${LAYER_SHA}`] },
};
const configJsonStr = JSON.stringify(configJson);
const CONFIG_SHA = sha256(Buffer.from(configJsonStr));
fs.writeFileSync(path.join(IMAGE_DIR, `${CONFIG_SHA}.json`), configJsonStr);

// Step 4: manifest.json
const manifest = [{ Config: `${CONFIG_SHA}.json`, RepoTags: [REPO_TAG], Layers: [`${LAYER_SHA}/layer.tar`] }];
fs.writeFileSync(path.join(IMAGE_DIR, 'manifest.json'), JSON.stringify(manifest));

// Step 5: repositories
const repositories = { [NAME]: { [VERSION]: LAYER_SHA, latest: LAYER_SHA } };
fs.writeFileSync(path.join(IMAGE_DIR, 'repositories'), JSON.stringify(repositories));

// Step 6: bundle into final image tar
const IMAGE_TAR = path.resolve(BUILD_DIR, `${NAME}-v${VERSION}-image.tar`);
execSync(`tar -cf "${IMAGE_TAR}" -C "${IMAGE_DIR}" .`);
fs.rmSync(IMAGE_DIR, { recursive: true });

const size = fs.statSync(IMAGE_TAR).size;
console.log(`[build-image] mimOE image tar created: build/${NAME}-v${VERSION}-image.tar (${(size / 1024).toFixed(0)} KB)`);
console.log(`[build-image] RepoTag: ${REPO_TAG}  LayerSHA: ${LAYER_SHA.slice(0, 12)}...`);
