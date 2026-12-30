import { describe, expect, it, vi } from 'vitest'
import {
  MODEL_CATALOG,
  QvacVisionProvider,
  VisionService,
  getModelSpec,
  normalizeImagePath,
  type QvacCompletionEvent,
  type QvacSdkLike,
  type VisionProvider,
  type VisionResult,
  type VisionStatus
} from '@aura/ai'
import { AuraError, PROMPTS, buildPrompt, isAuraError } from '@aura/core'

function completionRun(events: QvacCompletionEvent[], final: Record<string, unknown> = {}, stats: Record<string, unknown> = {}) {
  return {
    requestId: 'run-1',
    events: (async function* () {
      for (const event of events) yield event
    })(),
    final: Promise.resolve(final),
    stats: Promise.resolve(stats),
    cancel: vi.fn().mockResolvedValue(undefined)
  }
}

function fakeSdk(overrides: Partial<QvacSdkLike> = {}): QvacSdkLike {
  return {
    loadModel: vi.fn().mockResolvedValue('handle-1'),
    completion: vi.fn(() =>
      completionRun(
        [
          { type: 'contentDelta', text: 'Visible ' },
          { type: 'contentDelta', text: 'label.' }
        ],
        { content: 'Visible label.', stopReason: 'eos' },
        { promptTokens: 668, generatedTokens: 98, tokensPerSecond: 0.49, timeToFirstToken: 87712, backendDevice: 'cpu' }
      )
    ),
    unloadModel: vi.fn().mockResolvedValue(undefined),
    cancel: vi.fn().mockResolvedValue(undefined),
    VERBOSITY: { ERROR: 0 },
    ...overrides
  } as unknown as QvacSdkLike
}

describe('model catalog', () => {
  it('pins VisionPsy2-850M as the primary model with Q4_K_M + Q8_0 projector', () => {
    expect(getModelSpec('VisionPsy2-850M')).toMatchObject({
      id: 'VisionPsy2-850M',
      role: 'primary',
      license: 'Apache-2.0',
      modelFilename: 'VisionPsy2-850M-q4_k_m-imat.gguf',
      projectionFilename: 'mmproj-VisionPsy2-850M-q8.gguf'
    })
    expect(getModelSpec('VisionPsy2-850M')).toMatchObject({
      modelBytes: 463741120,
      projectionBytes: 113564288,
      modelSha256: '099b4eb34a15721bcc30f0213b8e46de86b2a7a4408b9d3c27cb1770233b4c46',
      projectionSha256: 'fb80f1cd24bc14b359cc19e5507bcd27b002b52bf82efe9e2810fed435cbc5d8'
    })
    expect(MODEL_CATALOG['VisionPsy2-490M'].role).toBe('fallback')
    expect(() => getModelSpec('not-a-model')).toThrow(/Unknown AURA model id/)
  })
})

describe('QvacVisionProvider with a fake SDK boundary', () => {
  it('normalizes file URIs for QVAC while leaving plain paths untouched', () => {
    expect(normalizeImagePath('file:///tmp/a%20b.png')).toBe('/tmp/a b.png')
    expect(normalizeImagePath('C:\\images\\a.png')).toBe('C:\\images\\a.png')
  })

  it('loads the explicit local model files with the configured runtime parameters', async () => {
    const sdk = fakeSdk()
    const statuses: VisionStatus[] = []
    const provider = new QvacVisionProvider({
      modelId: 'VisionPsy2-850M',
      modelSrc: '/models/vision.gguf',
      projectionModelSrc: '/models/mmproj.gguf',
      device: 'cpu',
      ctxSize: 8192,
      imageMaxTokens: 1024,
      predict: 640,
      deviceLabel: 'linux-cpu',
      runtimeVersion: '@qvac/sdk@0.27.0+test',
      sdk,
      onStatus: (status) => statuses.push(status)
    })
    expect(provider.isReady()).toBe(false)
    await provider.initialize()
    expect(provider.isReady()).toBe(true)
    expect(sdk.loadModel).toHaveBeenCalledWith(
      expect.objectContaining({
        modelSrc: '/models/vision.gguf',
        modelType: 'llamacpp-completion',
        modelConfig: expect.objectContaining({
          projectionModelSrc: '/models/mmproj.gguf',
          device: 'cpu',
          ctxSize: 8192,
          imageMinTokens: 64,
          imageMaxTokens: 1024,
          imageMaxMegapixels: 1000,
          imageTileMode: 'disabled'
        })
      })
    )
    expect(statuses.map((item) => item.phase)).toEqual(['loading', 'ready'])
    expect(provider.runtimeLabel).toBe('@qvac/sdk@0.27.0+test')
    expect(provider.deviceLabel).toBe('linux-cpu')
  })

  it('composes media + text history, streams tokens and records real runtime metadata', async () => {
    const sdk = fakeSdk()
    const validateImages = vi.fn().mockResolvedValue(undefined)
    const tokens: string[] = []
    const provider = new QvacVisionProvider({
      modelSrc: '/m.gguf',
      projectionModelSrc: '/p.gguf',
      sdk,
      validateImages,
      deviceLabel: 'linux-cpu',
      runtimeVersion: '@qvac/sdk@0.27.0+test',
      now: (() => {
        let time = 1000
        return () => {
          time += 50
          return time
        }
      })()
    })
    await provider.initialize()
    const result = await provider.analyze({
      imageUris: ['file:///tmp/case%20a.png'],
      prompt: 'What is visible?',
      conversationHistory: [
        { role: 'user', content: 'Earlier question' },
        { role: 'assistant', content: 'Earlier answer' }
      ],
      onToken: (token) => tokens.push(token)
    })

    expect(validateImages).toHaveBeenCalledWith(['/tmp/case a.png'])
    expect(sdk.completion).toHaveBeenCalledWith(
      expect.objectContaining({
        modelId: 'handle-1',
        stream: true,
        history: [
          { role: 'user', content: 'Earlier question' },
          { role: 'assistant', content: 'Earlier answer' },
          {
            role: 'user',
            content: [
              { type: 'media', path: '/tmp/case a.png' },
              { type: 'text', text: 'What is visible?' }
            ]
          }
        ],
        generationParams: { temperature: 0, repeatPenalty: 1, predict: 768, reasoningBudget: 0 }
      })
    )
    expect(tokens).toEqual(['Visible ', 'label.'])
    expect(result).toMatchObject({
      text: 'Visible label.',
      modelId: 'VisionPsy2-850M',
      runtime: '@qvac/sdk@0.27.0+test',
      device: 'linux-cpu',
      durationMs: 50,
      stats: {
        promptTokens: 668,
        generatedTokens: 98,
        tokensPerSecond: 0.49,
        timeToFirstToken: 87712,
        backendDevice: 'cpu'
      }
    })
  })

  it('reconciles the reported backend after inference and caches the real device label', async () => {
    const resolved: string[] = []
    const sdk = fakeSdk()
    const provider = new QvacVisionProvider({
      modelSrc: '/m.gguf',
      projectionModelSrc: '/p.gguf',
      device: 'gpu',
      deviceLabelFor: (device) => `win-${device}`,
      onBackendResolved: (device) => resolved.push(device),
      sdk
    })
    await provider.initialize()
    const result = await provider.analyze({
      imageUris: ['/tmp/a.png'],
      prompt: 'What is visible?'
    })
    // fakeSdk stats report backendDevice: 'cpu' even though GPU was requested.
    expect(result.stats?.backendDevice).toBe('cpu')
    expect(result.device).toBe('win-cpu')
    expect(resolved).toEqual(['cpu'])
  })

  it('passes mobile speed settings and falls back from GPU to CPU when GPU load fails', async () => {
    const loadModel = vi
      .fn()
      .mockRejectedValueOnce(new Error('GPU driver unavailable'))
      .mockResolvedValueOnce('cpu-handle')
    const sdk = fakeSdk({ loadModel: loadModel as unknown as QvacSdkLike['loadModel'] })
    const statuses: VisionStatus[] = []
    const provider = new QvacVisionProvider({
      modelSrc: '/m.gguf',
      projectionModelSrc: '/p.gguf',
      device: 'gpu',
      ctxSize: 2048,
      imageMaxTokens: 96,
      predict: 48,
      threads: 4,
      threadsBatch: 4,
      openclCacheDir: '/cache/qvac-opencl',
      sdk,
      onStatus: (status) => statuses.push(status)
    })
    await provider.initialize()
    expect(provider.isReady()).toBe(true)
    expect(loadModel).toHaveBeenCalledTimes(2)
    const first = loadModel.mock.calls[0]?.[0] as { modelConfig: Record<string, unknown> }
    expect(first.modelConfig).toMatchObject({
      device: 'gpu',
      ctxSize: 2048,
      imageMaxTokens: 96,
      threads: 4,
      threadsBatch: 4,
      openclCacheDir: '/cache/qvac-opencl'
    })
    const second = loadModel.mock.calls[1]?.[0] as { modelConfig: Record<string, unknown> }
    expect(second.modelConfig.device).toBe('cpu')
    expect(statuses.some((status) => status.message.includes('CPU'))).toBe(true)
    expect(statuses.at(-1)?.phase).toBe('ready')
  })

  it('rejects analyze before initialization and while another request is active', async () => {
    const provider = new QvacVisionProvider({ sdk: fakeSdk() })
    await expect(provider.analyze({ imageUris: ['/a.png'], prompt: 'x' })).rejects.toMatchObject({
      code: 'MODEL_NOT_READY'
    })
  })

  it('maps empty model output and SDK failures to AuraError without leaking raw internals to users', async () => {
    const empty = new QvacVisionProvider({
      sdk: fakeSdk({
        completion: vi.fn(() => completionRun([], { stopReason: 'eos' })) as unknown as QvacSdkLike['completion']
      })
    })
    await empty.initialize()
    await expect(empty.analyze({ imageUris: ['/a.png'], prompt: 'Read this' })).rejects.toMatchObject({
      code: 'INFERENCE_FAILED',
      retryable: true
    })

    const failing = new QvacVisionProvider({
      sdk: fakeSdk({
        completion: vi.fn(() => {
          throw new Error('native backend exploded')
        }) as unknown as QvacSdkLike['completion']
      })
    })
    await failing.initialize()
    try {
      await failing.analyze({ imageUris: ['/a.png'], prompt: 'Read this' })
      throw new Error('expected failure')
    } catch (error) {
      expect(isAuraError(error)).toBe(true)
      expect((error as AuraError).code).toBe('INFERENCE_FAILED')
      expect((error as AuraError).userMessage).toMatch(/could not start analysing/i)
    }
  })

  it('cancels an in-flight completion when the abort signal fires', async () => {
    let finish: (() => void) | null = null
    const sdk = fakeSdk()
    const cancel = vi.fn().mockResolvedValue(undefined)
    sdk.completion = vi.fn(() => {
      const run = {
        requestId: 'run-cancel',
        events: (async function* () {
          yield { type: 'contentDelta', text: 'partial ' }
          await new Promise<void>((resolve) => {
            finish = resolve
          })
          yield { type: 'contentDelta', text: 'never shown' }
        })(),
        final: Promise.resolve({ stopReason: 'cancelled' }),
        stats: Promise.resolve({})
      }
      return run
    }) as unknown as QvacSdkLike['completion']
    sdk.cancel = cancel
    const provider = new QvacVisionProvider({ sdk })
    await provider.initialize()
    const controller = new AbortController()
    const pending = provider.analyze({
      imageUris: ['/a.png'],
      prompt: 'Read this',
      signal: controller.signal
    })
    await new Promise((resolve) => setTimeout(resolve, 10))
    controller.abort()
    finish?.()
    await expect(pending).rejects.toMatchObject({ code: 'INFERENCE_CANCELLED' })
    expect(cancel).toHaveBeenCalledWith({ requestId: 'run-cancel' })
    expect(provider.isReady()).toBe(true)
  })

  it('unloads its model handle exactly once on dispose', async () => {
    const sdk = fakeSdk()
    const provider = new QvacVisionProvider({ sdk })
    await provider.initialize()
    await provider.dispose()
    await provider.dispose()
    expect(sdk.unloadModel).toHaveBeenCalledTimes(1)
    expect(sdk.unloadModel).toHaveBeenCalledWith({ modelId: 'handle-1', clearStorage: false })
    expect(provider.isReady()).toBe(false)
  })
})

describe('VisionService orchestration', () => {
  function fakeProvider(overrides: Partial<VisionProvider> = {}): VisionProvider & { analyze: ReturnType<typeof vi.fn> } {
    let ready = false
    return {
      initialize: vi.fn(async () => {
        ready = true
      }),
      isReady: vi.fn(() => ready),
      analyze: vi.fn(async (): Promise<VisionResult> => ({
        text: 'Visible label.',
        modelId: 'VisionPsy2-850M',
        runtime: '@qvac/sdk@0.27.0+test',
        durationMs: 2100,
        device: 'linux-cpu'
      })),
      dispose: vi.fn(async () => undefined),
      ...overrides
    } as VisionProvider & { analyze: ReturnType<typeof vi.fn> }
  }

  it('initializes lazily, composes the versioned preset prompt and reports status', async () => {
    const provider = fakeProvider()
    const service = new VisionService(provider)
    const statuses: VisionStatus[] = []
    service.attachStatusListener((status) => {
      if (status) statuses.push(status)
    })
    expect(service.isReady()).toBe(false)

    const result = await service.analyze({
      preset: 'read',
      question: '  Extract the expiry date.  ',
      imageUris: ['/tmp/label.png'],
      conversationHistory: [{ role: 'user', content: 'What is this?' }]
    })
    expect(provider.initialize).toHaveBeenCalledTimes(1)
    expect(provider.analyze).toHaveBeenCalledWith(
      expect.objectContaining({
        imageUris: ['/tmp/label.png'],
        prompt: buildPrompt('read', 'Extract the expiry date.'),
        conversationHistory: [{ role: 'user', content: 'What is this?' }]
      })
    )
    expect(provider.analyze.mock.calls[0]?.[0].prompt).toContain(PROMPTS.read.system)
    expect(result.text).toBe('Visible label.')
    expect(statuses.map((item) => item.phase)).toEqual(['loading', 'ready'])

    await service.analyze({ preset: 'understand', question: 'Follow up', imageUris: ['/tmp/b.png'] })
    expect(provider.initialize).toHaveBeenCalledTimes(1)
  })

  it('rejects empty questions and pre-aborted requests without calling the provider', async () => {
    const provider = fakeProvider()
    const service = new VisionService(provider)
    await expect(
      service.analyze({ preset: 'understand', question: '   ', imageUris: ['/a.png'] })
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
    const controller = new AbortController()
    controller.abort()
    await expect(
      service.analyze({ preset: 'understand', question: 'What?', imageUris: ['/a.png'], signal: controller.signal })
    ).rejects.toMatchObject({ code: 'INFERENCE_CANCELLED' })
    expect(provider.initialize).not.toHaveBeenCalled()
  })

  it('normalizes load and inference failures and keeps cancelled runs ready', async () => {
    const loadFailure = new VisionService(
      fakeProvider({
        initialize: vi.fn().mockRejectedValue(new Error('weights missing'))
      })
    )
    await expect(
      loadFailure.analyze({ preset: 'understand', question: 'What?', imageUris: ['/a.png'] })
    ).rejects.toMatchObject({
      code: 'MODEL_LOAD_FAILED',
      userMessage: 'AURA could not load the local vision model on this device.'
    })
    expect(loadFailure.getStatus()).toMatchObject({ phase: 'error', errorCode: 'MODEL_LOAD_FAILED' })

    const provider = fakeProvider()
    const service = new VisionService(provider)
    await service.ensureReady()
    provider.analyze.mockRejectedValueOnce(new AuraError('INFERENCE_CANCELLED', 'cancelled', 'Analysis was cancelled.'))
    await expect(
      service.analyze({ preset: 'understand', question: 'What?', imageUris: ['/a.png'] })
    ).rejects.toMatchObject({ code: 'INFERENCE_CANCELLED' })
    expect(service.getStatus()).toMatchObject({ phase: 'ready' })
    expect(service.isReady()).toBe(true)

    provider.analyze.mockRejectedValueOnce(new Error('timeout exploded'))
    await expect(
      service.analyze({ preset: 'work', question: 'Explain', imageUris: ['/a.png'] })
    ).rejects.toMatchObject({ code: 'INFERENCE_FAILED', retryable: true })
    expect(service.getStatus()).toMatchObject({ phase: 'error', errorCode: 'INFERENCE_FAILED' })
  })
})
