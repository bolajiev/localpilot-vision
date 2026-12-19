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
  /** Pinned Hugging Face resolve URL for the one-time desktop model download. */
  modelUrl: string
  projectionUrl: string
  modelSha256: string
  projectionSha256: string
  modelBytes: number
  projectionBytes: number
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
    source: 'https://huggingface.co/qvac/VisionPsy2-850M-GGUF',
    modelUrl: 'https://huggingface.co/qvac/VisionPsy2-850M-GGUF/resolve/main/VisionPsy2-850M-q4_k_m-imat.gguf',
    projectionUrl: 'https://huggingface.co/qvac/VisionPsy2-850M-GGUF/resolve/main/mmproj-VisionPsy2-850M-q8.gguf',
    modelSha256: '099b4eb34a15721bcc30f0213b8e46de86b2a7a4408b9d3c27cb1770233b4c46',
    projectionSha256: 'fb80f1cd24bc14b359cc19e5507bcd27b002b52bf82efe9e2810fed435cbc5d8',
    modelBytes: 463741120,
    projectionBytes: 113564288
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
    source: 'https://huggingface.co/qvac/VisionPsy2-490M-GGUF',
    modelUrl: 'https://huggingface.co/qvac/VisionPsy2-490M-GGUF/resolve/main/VisionPsy2-490M-q4_k_m-imat.gguf',
    projectionUrl: 'https://huggingface.co/qvac/VisionPsy2-490M-GGUF/resolve/main/mmproj-VisionPsy2-490M-q8.gguf',
    modelSha256: '4a4e4740e1867d54acaa0d1a2eb189c08e30e1a63a29ee93cd4e0da9116595be',
    projectionSha256: 'fc5ef34ef2f6d5f87aa6876f678db20d1c49c2eaa3cd59a9e860309a4870a622',
    modelBytes: 244321248,
    projectionBytes: 113564288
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
