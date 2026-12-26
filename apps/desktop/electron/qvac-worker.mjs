import { startWorker } from '@qvac/sdk/worker'
import { llmPlugin } from '@qvac/inference/llamacpp-completion/plugin'

// LocalPilot Vision only runs local vision/completion models. Registering just
// the llama.cpp completion plugin keeps unused audio/image engines out of the
// shipped desktop package and speeds up Bare worker startup.
export default function start({ ipc }, ready) {
  return startWorker(ipc, ready, { plugins: [llmPlugin] })
}
