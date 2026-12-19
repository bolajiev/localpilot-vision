#!/usr/bin/env tsx
/**
 * Reproducible AURA evaluation runner.
 *
 * Runs the three representative cases from AURA_Build_Specification.md §11
 * through the real local QVAC VisionPsy2-850M model (llama.cpp backend) using
 * the same versioned prompt presets the application sends. It never calls a
 * cloud vision API and never fabricates output: if the model or runtime fails,
 * the failure is recorded in the JSON output.
 *
 * Usage:
 *   npm run evaluate                 # run all cases (~15 min on 6 vCPU, CPU-only)
 *   npm run evaluate -- --dry-run    # print resolved config/prompts, no inference
 *   npm run evaluate -- --case B     # run a single case (A, B or C)
 *   npm run evaluate -- --out path   # write results somewhere else
 *
 * Requires the two GGUF files in .models/ (see README.md) unless
 * AURA_MODEL_PATH / AURA_MMPROJ_PATH point at them explicitly.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { arch, cpus, hostname, platform, release, totalmem } from 'node:os'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getModelSpec, QVAC_SDK_VERSION, type AuraModelId } from '@aura/ai'
import { buildPrompt, promptIdFor } from '@aura/core'
import type { CapabilityPreset } from '@aura/schemas'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// Loaded dynamically so the static type-checker/linter never needs the native
// runtime and so `--dry-run` stays side-effect free.
interface QvacSdkModule {
  VERBOSITY: { ERROR: number }
  loadModel(options: Record<string, unknown>): Promise<string>
  unloadModel(options: Record<string, unknown>): Promise<unknown>
  completion(options: Record<string, unknown>): {
    events: AsyncIterable<{ type?: string; text?: string }>
    final: Promise<{ content?: string; stopReason?: string }>
    stats?: Promise<Record<string, unknown> | undefined>
  }
}
const DEFAULT_OUT = resolve(ROOT, 'evaluation/outputs/qvac-eval.json')
const MODEL_ID: AuraModelId = 'VisionPsy2-850M'

interface EvalCase {
  caseId: 'A' | 'B' | 'C'
  image: string
  preset: CapabilityPreset
  question: string
  predict: number
}

const CASES: EvalCase[] = [
  {
    caseId: 'A',
    image: 'evaluation/cases/case-a-clear-component.png',
    preset: 'understand',
    question:
      'What is this object? Identify the visible labels and features. Separate observations from interpretation and state what cannot be determined from the image. Answer in under 110 words.',
    predict: 180
  },
  {
    caseId: 'B',
    image: 'evaluation/cases/case-b-blurry-label.png',
    preset: 'read',
    question:
      'Summarise this product label. Extract the product name, capacitance, voltage, lot number and expiry exactly as seen. Mark anything unreadable or cut off, and ask for a clearer image if needed. Answer in under 130 words.',
    predict: 220
  },
  {
    caseId: 'C',
    image: 'evaluation/cases/case-c-cropped-error.png',
    preset: 'work',
    question:
      'Explain what this error screen shows, what information is missing or cut off, and a safe next step. Do not claim you performed any action. Answer in under 120 words.',
    predict: 200
  }
]

/** Runtime settings recorded with every evaluation run. */
const EVAL_SETTINGS = {
  modelType: 'llamacpp-completion',
  modelConfig: {
    device: 'cpu',
    ctxSize: 8192,
    imageMinTokens: 64,
    imageMaxTokens: 512,
    imageMaxMegapixels: 1000,
    imageTileMode: 'disabled'
  },
  generation: {
    temperature: 0,
    repeatPenalty: 1,
    reasoningBudget: 0
  }
} as const

interface RunArgs {
  out: string
  dryRun: boolean
  only: string | null
}

function parseArgs(argv: string[]): RunArgs {
  let out = DEFAULT_OUT
  let dryRun = false
  let only: string | null = null
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--dry-run') dryRun = true
    else if (arg === '--out') {
      const next = argv[index + 1]
      if (!next) throw new Error('--out requires a path')
      out = resolve(process.cwd(), next)
      index += 1
    } else if (arg === '--case') {
      const next = argv[index + 1]
      if (!next) throw new Error('--case requires A, B or C')
      only = next.toUpperCase()
      index += 1
    } else if (arg?.startsWith('--out=')) {
      out = resolve(process.cwd(), arg.slice('--out='.length))
    } else if (arg?.startsWith('--case=')) {
      only = arg.slice('--case='.length).toUpperCase()
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }
  if (only && !CASES.some((item) => item.caseId === only)) {
    throw new Error(`Unknown case: ${only}`)
  }
  return { out, dryRun, only }
}

function resolveModelFiles(): { modelPath: string; projectionPath: string } {
  const spec = getModelSpec(MODEL_ID)
  const modelPath = process.env.AURA_MODEL_PATH
    ? resolve(process.env.AURA_MODEL_PATH)
    : resolve(ROOT, '.models', spec.modelFilename)
  const projectionPath = process.env.AURA_MMPROJ_PATH
    ? resolve(process.env.AURA_MMPROJ_PATH)
    : resolve(ROOT, '.models', spec.projectionFilename)
  for (const file of [modelPath, projectionPath]) {
    if (!existsSync(file)) {
      throw new Error(
        `Model file not found: ${file}. Download the VisionPsy2-850M GGUF files into .models/ (see README.md) or set AURA_MODEL_PATH / AURA_MMPROJ_PATH.`
      )
    }
  }
  return { modelPath, projectionPath }
}

function sha256File(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

function buildJobs(only: string | null) {
  return CASES.filter((item) => !only || item.caseId === only).map((item) => {
    const imagePath = resolve(ROOT, item.image)
    if (!existsSync(imagePath)) {
      throw new Error(`Evaluation image missing: ${item.image}. Run python3 scripts/generate-eval-images.py first.`)
    }
    return {
      ...item,
      imagePath,
      promptId: promptIdFor(item.preset),
      prompt: buildPrompt(item.preset, item.question)
    }
  })
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))
  const qvac = (await import('@qvac/sdk')) as unknown as QvacSdkModule
  const spec = getModelSpec(MODEL_ID)
  const files = resolveModelFiles()
  const jobs = buildJobs(args.only)

  const environment = {
    platform: platform(),
    arch: arch(),
    release: release(),
    hostname: hostname(),
    cpuModel: cpus()[0]?.model?.trim() ?? 'unknown',
    cpuCount: cpus().length,
    totalMemoryBytes: totalmem(),
    nodeVersion: process.version,
    backendDevice: EVAL_SETTINGS.modelConfig.device
  }

  const modelConfig = {
    ...EVAL_SETTINGS.modelConfig,
    projectionModelSrc: files.projectionPath,
    verbosity: qvac.VERBOSITY.ERROR
  }

  if (args.dryRun) {
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          modelId: spec.id,
          sdkVersion: QVAC_SDK_VERSION,
          modelFiles: [
            { role: 'model', path: relative(ROOT, files.modelPath), bytes: statSync(files.modelPath).size },
            { role: 'projector', path: relative(ROOT, files.projectionPath), bytes: statSync(files.projectionPath).size }
          ],
          environment,
          settings: EVAL_SETTINGS,
          jobs: jobs.map((job) => ({
            caseId: job.caseId,
            image: job.image,
            preset: job.preset,
            promptId: job.promptId,
            promptChars: job.prompt.length,
            predict: job.predict
          }))
        },
        null,
        2
      )
    )
    return
  }

  const started = Date.now()
  const modelStarted = Date.now()
  console.error(`Loading ${spec.id} from ${relative(ROOT, files.modelPath)} (${EVAL_SETTINGS.modelConfig.device})...`)
  const modelHandle = await qvac.loadModel({
    modelSrc: files.modelPath,
    modelType: EVAL_SETTINGS.modelType,
    modelConfig
  })
  const modelLoadMs = Date.now() - modelStarted
  console.error(`Model ready in ${(modelLoadMs / 1000).toFixed(1)}s`)

  const results: Array<Record<string, unknown>> = []
  try {
    for (const job of jobs) {
      const caseStarted = Date.now()
      console.error(`Running case ${job.caseId} (${job.preset}, predict=${job.predict})...`)
      try {
        const run = qvac.completion({
          modelId: modelHandle,
          history: [
            {
              role: 'user',
              content: [
                { type: 'media', path: job.imagePath },
                { type: 'text', text: job.prompt }
              ]
            }
          ],
          stream: true,
          generationParams: {
            ...EVAL_SETTINGS.generation,
            predict: job.predict
          }
        })
        let streamed = ''
        for await (const event of run.events) {
          if (event.type === 'contentDelta' && typeof event.text === 'string') {
            streamed += event.text
          }
        }
        const final = await run.final
        const stats = await run.stats
        const durationMs = Date.now() - caseStarted
        const text = (streamed.trim() ? streamed : typeof final.content === 'string' ? final.content : '').trim()
        console.error(`Case ${job.caseId}: ${text.length} chars in ${(durationMs / 1000).toFixed(1)}s`)
        results.push({
          caseId: job.caseId,
          image: job.image,
          imageSha256: sha256File(job.imagePath),
          preset: job.preset,
          promptId: job.promptId,
          question: job.question,
          prompt: job.prompt,
          predict: job.predict,
          text,
          stopReason: final.stopReason ?? null,
          durationMs,
          error: text ? null : 'Model returned an empty response',
          stats: stats ?? null
        })
      } catch (error) {
        const durationMs = Date.now() - caseStarted
        const message = error instanceof Error ? error.message : String(error)
        console.error(`Case ${job.caseId} failed after ${(durationMs / 1000).toFixed(1)}s: ${message}`)
        results.push({
          caseId: job.caseId,
          image: job.image,
          imageSha256: sha256File(job.imagePath),
          preset: job.preset,
          promptId: job.promptId,
          question: job.question,
          prompt: job.prompt,
          predict: job.predict,
          text: '',
          stopReason: null,
          durationMs,
          error: message,
          stats: null
        })
      }
    }
  } finally {
    await qvac.unloadModel({ modelId: modelHandle, clearStorage: false }).catch(() => undefined)
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    runner: 'scripts/run-evaluation.ts',
    environment,
    runtime: {
      sdkPackage: '@qvac/sdk',
      sdkVersion: QVAC_SDK_VERSION,
      modelId: spec.id,
      quantization: spec.quantization,
      license: spec.license,
      source: spec.source,
      modelType: EVAL_SETTINGS.modelType,
      modelConfig,
      generation: EVAL_SETTINGS.generation,
      modelLoadMs,
      totalMs: Date.now() - started
    },
    modelFiles: [
      { role: 'model', file: relative(ROOT, files.modelPath), bytes: statSync(files.modelPath).size, sha256: sha256File(files.modelPath) },
      {
        role: 'projector',
        file: relative(ROOT, files.projectionPath),
        bytes: statSync(files.projectionPath).size,
        sha256: sha256File(files.projectionPath)
      }
    ],
    cases: results
  }

  mkdirSync(dirname(args.out), { recursive: true })
  writeFileSync(args.out, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
  console.error(`Wrote ${relative(ROOT, args.out)}`)
  if (results.some((result) => result.error)) process.exitCode = 1
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
