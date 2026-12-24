import { useRef } from "react";
import type { Confirmation } from "../use-studio";
import { Button } from "./button";
import { Modal, ModalActions, ModalBody } from "./modal";

export function ConfirmationDialog({ title, description, action, close, accept }: Confirmation) {
  const confirmed = useRef(false);
  return (
    <Modal
      headingId="confirm-title"
      close={() => {
        close();
        if (confirmed.current) accept();
      }}
    >
      {(dismiss) => (
        <>
          <ModalBody>
            <h2 id="confirm-title" className="text-heading-20">
              {title}
            </h2>
            <p>{description}</p>
          </ModalBody>
          <ModalActions>
            <Button onClick={dismiss}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                confirmed.current = true;
                dismiss();
              }}
            >
              {action}
            </Button>
          </ModalActions>
        </>
      )}
    </Modal>
  );
}
