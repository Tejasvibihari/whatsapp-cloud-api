import { Alert, Badge, Button, Modal } from '@/components/ui';
import { StatusBadge } from '@/components/common/StatusBadge';
import { TEMPLATE_CATEGORIES, TEMPLATE_STATUS } from '@/constants/status';
import { TemplatePreview } from './TemplatePreview';

/** Read-only template details: status, rejection reason, phone preview. */
export function TemplateDetailModal({ template, onClose }) {
  return (
    <Modal open={Boolean(template)} onClose={onClose} size="lg">
      {template && (
        <>
          <Modal.Header title={<span className="font-mono">{template.name}</span>} description={`${TEMPLATE_CATEGORIES[template.category] ?? template.category} template · ${template.language}`} />
          <Modal.Body className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge map={TEMPLATE_STATUS} status={template.status} />
              <Badge tone="outline">{TEMPLATE_CATEGORIES[template.category]}</Badge>
              <Badge tone="outline">
                <span className="font-mono uppercase">{template.language}</span>
              </Badge>
            </div>
            {template.status === 'rejected' && (
              <Alert variant="error" title="Rejected by Meta">
                {template.rejectionReason || 'Open Meta WhatsApp Manager to see why, then edit and resubmit it.'}
              </Alert>
            )}
            {template.status === 'approved' && !template.sendable && template.unsupportedReason && (
              <Alert variant="warning" title="Can’t be sent from this dashboard yet">
                {template.unsupportedReason}
              </Alert>
            )}
            {template.status === 'pending' && (
              <Alert variant="warning" title="In review">
                Meta usually reviews templates within 24 hours. It can’t be used in broadcasts or flows until it’s approved.
              </Alert>
            )}
            <TemplatePreview template={template} />
            <div>
              <p className="mb-1.5 text-xs text-ink-3">Body with variables</p>
              <pre className="rounded-control bg-raised p-3 font-mono text-xs leading-5 whitespace-pre-wrap text-ink-2" lang={template.language}>
                {template.body}
              </pre>
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button onClick={onClose}>Close</Button>
          </Modal.Footer>
        </>
      )}
    </Modal>
  );
}
