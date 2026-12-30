import { Modal } from './Modal'
import { Icon } from './Icons'

/** Full-image preview used by intake, pending follow-ups and chat attachments. */
export function ImagePreviewDialog({
  src,
  title,
  onClose
}: {
  src: string | null
  title: string
  onClose: () => void
}) {
  if (!src) return null
  return (
    <Modal
      title={title}
      subtitle="Photo preview"
      size="lg"
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          <Icon name="close" size={15} />
          Close
        </button>
      }
    >
      <div className="lp-image-preview">
        <img src={src} alt={`Preview image: ${title}`} draggable={false} />
      </div>
    </Modal>
  )
}
