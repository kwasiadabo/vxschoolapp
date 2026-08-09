import { Modal } from '../../components/Modal';
import { StudentIdCard } from './StudentIdCard';
import { printReport, useClearPrintClassAfterPrint } from '../accounting/usePrintDocument';

// A single student's ID card, opened from a row action (Directory, etc.)
// without leaving the page.
export function StudentIdCardModal({ student, onClose }) {
  useClearPrintClassAfterPrint();

  return (
    <Modal
      open={!!student}
      onClose={onClose}
      title={student ? `Student ID Card — ${student.fullName}` : 'Student ID Card'}
      panelClassName="id-card-preview-modal"
    >
      {student && (
        <>
          <div className="id-card-modal-preview id-card-print-area">
            <StudentIdCard student={student} />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={printReport}>Print</button>
          </div>
        </>
      )}
    </Modal>
  );
}
