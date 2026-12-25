'use strict';

const os = require('node:os');


// Defaults for both launchers. Set overrides in .env.
const MIB = 1024 * 1024;
const RESOURCE_DEFAULTS = Object.freeze({
  // Bun manages its own JavaScript heap. Use the existing budget as a
  // low-memory profile hint only, without passing V8 flags to JavaScriptCore.
  lowMemoryMiB: 1024,
  preferredHeapMiB: 3072,
  heapShare: 0.60,
  heapStepMiB: 64,
  minimumHeapMiB: 128,
  maximumHeapMiB: 32768,
  minimumAutoWorkers: 4,
  maximumAutoWorkers: 8,
  maximumWorkers: 32,
  cpuPriority: 'normal',
});

const CPU_PRIORITIES = Object.freeze({
  normal: os.constants.priority.PRIORITY_NORMAL,
  'above-normal': os.constants.priority.PRIORITY_ABOVE_NORMAL,
  'below-normal': os.constants.priority.PRIORITY_BELOW_NORMAL,
});

function hostResources() {
  const physicalBytes = os.totalmem();
  const constrainedBytes = process.constrainedMemory();
  const memoryBytes = constrainedBytes > 0 ? Math.min(physicalBytes, constrainedBytes) : physicalBytes;
  return { memoryMiB: Math.floor(memoryBytes / MIB), parallelism: os.availableParallelism() };
}

function readInteger(value, name, minimum, maximum, allowed = 'an integer') {
  const number = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(number) || number < minimum || number > maximum) {
    throw new Error(`${name} must be ${allowed} from ${minimum} to ${maximum}.`);
  }
  return number;
}

function cpuPriority(env) {
  const name = env.NEXUS_CPU_PRIORITY?.trim().toLowerCase() || RESOURCE_DEFAULTS.cpuPriority;
  if (!Object.hasOwn(CPU_PRIORITIES, name)) {
    throw new Error('NEXUS_CPU_PRIORITY must be normal, above-normal, or below-normal.');
  }
  return name;
}

function launchResources(env = process.env, host = hostResources()) {
  const limits = RESOURCE_DEFAULTS;
  const heapSetting = env.NEXUS_HEAP_MB?.trim().toLowerCase() || 'auto';
  const workerSetting = env.UV_THREADPOOL_SIZE?.trim();
  const budget = Math.floor(host.memoryMiB * limits.heapShare / limits.heapStepMiB) * limits.heapStepMiB;
  const automaticHeap = Math.max(limits.minimumHeapMiB, Math.min(limits.preferredHeapMiB, budget));
  const automaticWorkers = Math.max(limits.minimumAutoWorkers, Math.min(limits.maximumAutoWorkers, host.parallelism));
  const heapMiB = heapSetting === 'auto' ? automaticHeap :
    readInteger(heapSetting, 'NEXUS_HEAP_MB', limits.minimumHeapMiB, limits.maximumHeapMiB, 'auto or an integer');
  const workers = workerSetting ? readInteger(workerSetting, 'UV_THREADPOOL_SIZE', 1, limits.maximumWorkers) : automaticWorkers;
  return { heapMiB, workers, priority: cpuPriority(env) };
}

function configureRuntime() {
  const requested = cpuPriority(process.env);
  let priority = 'system default';
  if (requested !== 'normal') {
    try {
      os.setPriority(0, CPU_PRIORITIES[requested]);
      priority = requested;
    } catch {
      console.warn(`[Nexus runtime] Could not apply ${requested} CPU priority. Using the current OS priority.`);
    }
  }
  console.info(`[Nexus] Bun ${Bun.version} | automatic memory management | CPU priority: ${priority}`);
}

if (require.main === module) {
  try {
    const resources = launchResources();
    const profile = resources.heapMiB <= RESOURCE_DEFAULTS.lowMemoryMiB ? 'compact' : 'standard';
    console.log(`NEXUS_RESOURCES ${profile} ${resources.workers}`);
  } catch (error) {
    console.error('[Nexus runtime]', error.message);
    process.exitCode = 1;
  }
}

module.exports = { launchResources, configureRuntime };
