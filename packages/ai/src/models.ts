export const QVAC_SDK_VERSION = '0.27.0'

export type AuraModelId = 'VisionPsy2-850M' | 'VisionPsy2-490M'

export interface ModelSpec {
  id: AuraModelId
  sdkModelConstant: string
  sdkProjectionConstant: string
  /** Recommended local GGUF filenames from qvac/VisionPsy2-<size>-GGUF. */
  modelFilename: string
  projectionFilename: string
  role: 'primary' | 'fallback'
  quantization: string
  license: string
  source: string
}

export const MODEL_CATALOG: Readonly<Record<AuraModelId, ModelSpec>> = {
  'VisionPsy2-850M': {
    id: 'VisionPsy2-850M',
    sdkModelConstant: 'VISIONPSY2_850M_MULTIMODAL_Q4_K_M',
    sdkProjectionConstant: 'MMPROJ_VISIONPSY2_850M_MULTIMODAL_Q8_0',
    modelFilename: 'VisionPsy2-850M-q4_k_m-imat.gguf',
    projectionFilename: 'mmproj-VisionPsy2-850M-q8.gguf',
    role: 'primary',
    quantization: 'Q4_K_M (imatrix GGUF) + Q8_0 vision projector',
    license: 'Apache-2.0',
    source: 'https://huggingface.co/qvac/VisionPsy2-850M-GGUF'
  },
  'VisionPsy2-490M': {
    id: 'VisionPsy2-490M',
    sdkModelConstant: 'VISIONPSY2_490M_MULTIMODAL_Q4_K_M',
    sdkProjectionConstant: 'MMPROJ_VISIONPSY2_490M_MULTIMODAL_Q8_0',
    modelFilename: 'VisionPsy2-490M-q4_k_m-imat.gguf',
    projectionFilename: 'mmproj-VisionPsy2-490M-q8.gguf',
    role: 'fallback',
    quantization: 'Q4_K_M GGUF + Q8_0 vision projector',
    license: 'Apache-2.0',
    source: 'https://huggingface.co/qvac/VisionPsy2-490M-GGUF'
  }
}

export const PRIMARY_MODEL_ID: AuraModelId = 'VisionPsy2-850M'
export const FALLBACK_MODEL_ID: AuraModelId = 'VisionPsy2-490M'

export function getModelSpec(modelId: string): ModelSpec {
  const spec = MODEL_CATALOG[modelId as AuraModelId]
  if (!spec) {
    throw new Error(`Unknown AURA model id: ${modelId}`)
  }
  return spec
}
