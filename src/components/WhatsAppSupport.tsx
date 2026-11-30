
import { useState } from 'react';
import { createPortal } from 'react-dom';
import './WhatsAppSupport.css';


interface WhatsAppSupportProps {
  studentName?: string;
  studentId?: string;
  batch?: string;
}

const WhatsAppSupport = ({
  studentName,
  studentId,
  batch,
}: WhatsAppSupportProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [category, setCategory] = useState('');
  const [issue, setIssue] = useState('');

  const phoneNumber = '447445115863';

  const categories = [
    'Technical Issue',
    'Login Issue',
    'Live Class Issue',
    'Recorded Lecture Issue',
    'Attendance Issue',
    'Assignment Issue',
    'Course Related Query',
    'Payment Issue',
    'Certification Query',
    'Placement Support',
    'Other',
  ];

  const handleWhatsApp = () => {
    if (!category || !issue.trim()) {
      alert('Please select a category and describe your issue.');
      return;
    }

    const message = [
      '*Brit Institute - Student Support*',
      '',
      'Hello Support Team,',
      '',
      'I need assistance with my LMS.',
      '',
      `*Student Name:* ${studentName || 'Not provided'}`,
      `*Student ID:* ${studentId || 'Not provided'}`,
      `*Batch:* ${batch || 'Not provided'}`,
      `*Issue Category:* ${category}`,
      '',
      '*Issue Description:*',
      issue.trim(),
      '',
      'Please help me resolve this issue.',
      '',
      'Thank you.',
    ].join('\n');

    const whatsappURL =
      `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;

    window.open(
      whatsappURL,
      '_blank',
      'noopener,noreferrer'
    );
  };

  return createPortal(
    <div className="bi-whatsapp-container">

      {isOpen && (
        <div className="bi-whatsapp-popup">

          {/* Header */}
          <div className="bi-whatsapp-header">

            <div className="bi-whatsapp-header-info">
              <WhatsAppIcon size={32} />

              <div>
                <h3>Brit Institute Support</h3>
                <p>Student Help Desk</p>
              </div>
            </div>

            <button
              type="button"
              className="bi-whatsapp-close"
              onClick={() => setIsOpen(false)}
              aria-label="Close support"
            >
              ×
            </button>

          </div>

          {/* Welcome Message */}
          <div className="bi-whatsapp-welcome">

            <div className="bi-whatsapp-bubble">
              <strong>
                👋 Hello {studentName || 'Student'}!
              </strong>

              <p>
                Welcome to Brit Institute Student Support.
                How can we help you today?
              </p>
            </div>

          </div>

          {/* Support Form */}
          <div className="bi-whatsapp-form">

            <label htmlFor="bi-support-category">
              Select Issue Category
            </label>

            <select
              id="bi-support-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">
                Select your issue
              </option>

              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <label htmlFor="bi-support-description">
              Describe Your Issue
            </label>

            <textarea
              id="bi-support-description"
              value={issue}
              onChange={(e) => setIssue(e.target.value)}
              placeholder="Please explain the issue you are facing..."
              rows={4}
              maxLength={1500}
            />

            <span className="bi-whatsapp-count">
              {issue.length}/1500
            </span>

            <button
              type="button"
              className="bi-whatsapp-send"
              onClick={handleWhatsApp}
              disabled={!category || !issue.trim()}
            >
              <WhatsAppIcon size={22} />
              Continue to WhatsApp
            </button>

            <p className="bi-whatsapp-note">
              Your message will open in WhatsApp.
              Press Send to contact our support team.
            </p>

            <p className="bi-whatsapp-note">
              Please do not share passwords, OTPs
              or payment card details.
            </p>

          </div>

          {/* Footer */}
          <div className="bi-whatsapp-footer">
            <p>Powered by Brit Institute</p>

            <a
              href="https://britinstitute.uk"
              target="_blank"
              rel="noopener noreferrer"
            >
              britinstitute.uk
            </a>
          </div>

        </div>
      )}

      {/* Floating Button */}
      <div className="bi-whatsapp-floating">

        {!isOpen && (
          <button
            type="button"
            className="bi-whatsapp-label"
            onClick={() => setIsOpen(true)}
          >
            Need Help?
          </button>
        )}

        <button
          type="button"
          className="bi-whatsapp-button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label={
            isOpen ? 'Close support' : 'Open WhatsApp support'
          }
          aria-expanded={isOpen}
        >
          {isOpen ? (
            <span>×</span>
          ) : (
            <WhatsAppIcon size={35} />
          )}
        </button>

      </div>

    </div>,
    document.body
  );
};

const WhatsAppIcon = ({ size = 24 }: { size?: number }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.297-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.095 3.2 5.076 4.487.709.306 1.262.489 1.693.625.712.227 1.358.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347M12.05 21.785h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.265c.002-5.45 4.437-9.884 9.888-9.884a9.825 9.825 0 016.988 2.896 9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
  </svg>
);

export default WhatsAppSupport;
