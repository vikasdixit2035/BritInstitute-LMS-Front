
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { chatbotAPI } from '../api';
import './WhatsAppSupport.css';
import { useFloatingDrag } from './useFloatingDrag';

interface WhatsAppSupportProps {
  studentName?: string;
  studentId?: string;
  batch?: string;
  username?: string;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  needsHumanSupport?: boolean;
  resolved?: boolean;
  showFeedback?: boolean;
}

const categories = [
  'Technical Issue',
  'Login Issue',
  'Live Class Issue',
  'Recorded Lecture Issue',
  'Attendance Issue',
  'Assignment Issue',
  'Course Related Query',
  'Study Material Issue',
  'Project Issue',
  'Payment Issue',
  'Certification Query',
  'Placement Support',
  'Other',
];

const quickQuestions = [
  'Attendance Issue',
  'Live Class Issue',
  'Recorded Lecture Issue',
  'Login Issue',
  'Assignment Issue',
  'Payment Issue',
  'Certification Query',
  'Placement Support',
];

const WhatsAppSupport = ({
  studentName,
  username,
}: WhatsAppSupportProps) => {

  const floatingDrag = useFloatingDrag<HTMLDivElement>();

  // Existing chatbot states

  const [isOpen, setIsOpen] = useState(false);
  const [category, setCategory] = useState('');
  const [issue, setIssue] = useState('');
  const [loading, setLoading] = useState(false);

  // Human support form states

  const [showSupportForm, setShowSupportForm] =
    useState(false);

  const [supportUsername, setSupportUsername] =
    useState('');

  const [supportBatch, setSupportBatch] =
    useState('');

  const [supportCategory, setSupportCategory] =
    useState('');

  const [supportDescription, setSupportDescription] =
    useState('');

  const [supportConsent, setSupportConsent] =
    useState(false);

  const [formError, setFormError] =
    useState('');

  // Existing WhatsApp support number

  const phoneNumber = '447445115863';

  const welcomeMessage = (): ChatMessage => ({
    role: 'assistant',
    content:
      `👋 Hello ${studentName || 'Student'}!\n\n` +
      'Welcome to Brit Institute Student Support.\n\n' +
      'I am your automated support assistant. ' +
      'Select an issue below or type your question.',
  });

  const [messages, setMessages] =
    useState<ChatMessage[]>([
      welcomeMessage(),
    ]);

  const messagesEndRef =
    useRef<HTMLDivElement>(null);

  const sendingRef = useRef(false);

  // Automatically scroll to latest message

  useEffect(() => {
    if (isOpen && !showSupportForm) {
      messagesEndRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [messages, loading, isOpen, showSupportForm]);

  // Send question to chatbot API

  const handleSend = async (
    customQuestion?: string
  ) => {

    const question = (
      customQuestion || issue
    ).trim();

    if (!question || sendingRef.current) {
      return;
    }

    sendingRef.current = true;

    const selectedCategory =
      categories.includes(question)
        ? question
        : category;

    if (categories.includes(question)) {
      setCategory(question);
    }

    const previousMessages = messages
      .slice(-10)
      .map((message) => ({
        role: message.role,
        content: message.content,
      }));

    setMessages((prev) => [
      ...prev,
      {
        role: 'user',
        content: question,
      },
    ]);

    setIssue('');
    setLoading(true);

    try {

      const formattedQuestion = selectedCategory
        ? `Category: ${selectedCategory}\nQuestion: ${question}`
        : question;

      const response = await chatbotAPI.ask(
        formattedQuestion,
        previousMessages
      );

      const data = response.data;

      if (!data.success) {
        throw new Error('Chatbot request failed');
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',

          content:
            data.reply ||
            'Please contact our support team.',

          needsHumanSupport:
            data.needsHumanSupport || false,

          resolved:
            data.resolved || false,

          showFeedback:
            !data.resolved &&
            !data.needsHumanSupport &&
            data.category !== 'Greeting',
        },
      ]);

    } catch {

      console.error('Chatbot request failed');

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',

          content:
            'Sorry, I am unable to process your request right now.\n\n' +
            'Please try again or contact our human support team.',

          needsHumanSupport: true,
        },
      ]);

    } finally {

      setLoading(false);
      sendingRef.current = false;

    }
  };

  // Open human support form instead of WhatsApp

  const handleWhatsApp = () => {

    const recentQuestions = messages
      .filter(
        (message) =>
          message.role === 'user' &&
          !['yes', 'no'].includes(
            message.content.trim().toLowerCase()
          ) &&
          !categories.includes(message.content)
      )
      .map((message) => message.content);

    setSupportUsername(
      username || supportUsername
    );

    setSupportCategory(
      category || supportCategory
    );

    setSupportDescription(
      (
        issue.trim() ||
        recentQuestions.slice(-1)[0] ||
        supportDescription
      ).slice(0, 1500)
    );

    setFormError('');
    setShowSupportForm(true);
  };

  // Submit student support form

  const handleSupportSubmit = () => {

    if (
      !supportUsername.trim() ||
      !supportBatch.trim() ||
      !supportCategory ||
      !supportDescription.trim()
    ) {

      setFormError(
        'Please complete all required fields.'
      );

      return;
    }

    if (!supportConsent) {

      setFormError(
        'Please provide permission to investigate your account.'
      );

      return;
    }

    setFormError('');

    const message = [
      '*Brit Institute - Student Support*',
      '',
      'Hello Support Team,',
      '',
      'I need assistance with my LMS.',
      '',
      `*Student Name:* ${studentName || 'Student'}`,
      `*Username:* ${supportUsername.trim()}`,
      `*Batch:* ${supportBatch.trim()}`,
      `*Issue Category:* ${supportCategory}`,
      '',
      '*Issue Description:*',
      supportDescription.trim(),
      '',
      '*Account Investigation Consent:* Yes',
      '',
      'I authorise the technical support team to investigate my LMS account and cross-check whether my reported issue has been resolved.',
      '',
      'Please help me resolve this issue.',
      '',
      'Thank you.',
    ].join('\n');

    const whatsappURL =
      `https://wa.me/${phoneNumber}?text=` +
      encodeURIComponent(message);

    window.open(
      whatsappURL,
      '_blank',
      'noopener,noreferrer'
    );
  };

  // Return to chatbot

  const handleBackToChat = () => {
    setShowSupportForm(false);
    setFormError('');
  };

  // Close complete popup

  const handleClose = () => {
    setIsOpen(false);
    setShowSupportForm(false);
    setFormError('');
  };

  // Toggle original WhatsApp button

  const handleToggle = () => {
    if (isOpen) {
      handleClose();
    } else {
      setShowSupportForm(false);
      setIsOpen(true);
    }
  };

  // Clear conversation

  const handleClearChat = () => {

    if (loading) return;

    setMessages([
      welcomeMessage(),
    ]);

    setIssue('');
    setCategory('');
  };

  return createPortal(

    <div className="bi-whatsapp-container">

      {/* EXISTING CHATBOT POPUP */}

      {isOpen && !showSupportForm && (

        <div className="bi-whatsapp-popup">

          {/* Header */}

          <div className="bi-whatsapp-header">

            <div className="bi-whatsapp-header-info">

              <WhatsAppIcon size={32} />

              <div>

                <h3>Brit Institute Support</h3>

                <p>
                  ● Automated Support | 24/7
                </p>

              </div>

            </div>

            <button
              type="button"
              className="bi-whatsapp-close"
              onClick={handleClose}
              aria-label="Close support"
            >
              ×
            </button>

          </div>

          {/* Issue Category */}

          <div className="bi-chat-category">

            <select
              value={category}
              aria-label="Issue category"
              onChange={(e) =>
                setCategory(e.target.value)
              }
            >

              <option value="">
                Select issue category (optional)
              </option>

              {categories.map((item) => (

                <option
                  key={item}
                  value={item}
                >
                  {item}
                </option>

              ))}

            </select>

          </div>

          {/* Chat Messages */}

          <div
            className="bi-chat-messages"
            role="log"
            aria-live="polite"
          >

            {messages.map((message, index) => (

              <div
                key={index}
                className={
                  `bi-chat-message bi-chat-${message.role}`
                }
              >

                {message.role === 'assistant' && (

                  <strong className="bi-chat-name">
                    Brit Institute Support Bot
                  </strong>

                )}

                <div className="bi-chat-text">
                  {message.content}
                </div>

                {/* Feedback Buttons */}

                {message.showFeedback &&
                  index === messages.length - 1 &&
                  !loading && (

                    <div className="bi-chat-feedback">

                      <button
                        type="button"
                        onClick={() =>
                          void handleSend('Yes')
                        }
                      >
                        ✓ Yes, resolved
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void handleSend('No')
                        }
                      >
                        No, need help
                      </button>

                    </div>

                  )}

                {/* Human Support Escalation */}

                {message.needsHumanSupport && (

                  <button
                    type="button"
                    className="bi-chat-escalate"
                    onClick={handleWhatsApp}
                  >

                    <WhatsAppIcon size={18} />

                    Connect with Support Team

                  </button>

                )}

              </div>

            ))}

            {/* Quick Questions */}

            {messages.length === 1 && (

              <div className="bi-chat-quick-options">

                {quickQuestions.map((question) => (

                  <button
                    key={question}
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      void handleSend(question)
                    }
                  >
                    {question}
                  </button>

                ))}

              </div>

            )}

            {/* Typing Indicator */}

            {loading && (

              <div className="bi-chat-message bi-chat-assistant">

                <div className="bi-chat-typing">

                  <span />
                  <span />
                  <span />

                </div>

              </div>

            )}

            <div ref={messagesEndRef} />

          </div>

          {/* Chat Input */}

          <div className="bi-chat-input-area">

            <form
              className="bi-chat-input"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
            >

              <textarea
                value={issue}
                onChange={(e) =>
                  setIssue(e.target.value)
                }
                placeholder="Type your question..."
                aria-label="Type your question"
                rows={2}
                maxLength={1500}
                onKeyDown={(e) => {

                  if (
                    e.key === 'Enter' &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {

                    e.preventDefault();
                    void handleSend();

                  }

                }}
              />

              <button
                type="submit"
                className="bi-chat-send"
                disabled={
                  !issue.trim() || loading
                }
                aria-label="Send message"
              >
                ➤
              </button>

            </form>

            {/* Human Support Button */}

            <button
              type="button"
              className="bi-whatsapp-send"
              onClick={handleWhatsApp}
            >

              <WhatsAppIcon size={21} />

              Talk to Human Support

            </button>

            {/* Clear Chat */}

            <button
              type="button"
              className="bi-chat-clear"
              disabled={loading}
              onClick={handleClearChat}
            >
              Clear Conversation
            </button>

            <p className="bi-whatsapp-note">
              Do not share passwords, OTPs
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

      {/* NEW HUMAN SUPPORT FORM */}

      {isOpen && showSupportForm && (

        <div className="bi-support-popup">

          {/* Form Header */}

          <div className="bi-support-header">

            <div className="bi-support-header-info">

              <div className="bi-support-icon">
                <WhatsAppIcon size={30} />
              </div>

              <div>

                <h3>Student Support Request</h3>

                <p>Brit Institute Technical Support</p>

              </div>

            </div>

            <button
              type="button"
              className="bi-support-close"
              onClick={handleClose}
              aria-label="Close support"
            >
              ×
            </button>

          </div>

          {/* Support Form */}

          <form
            className="bi-support-form"
            onSubmit={(e) => {
              e.preventDefault();
              handleSupportSubmit();
            }}
          >

            <div className="bi-support-welcome">

              <h4>We are here to help!</h4>

              <p>
                Please fill in the details below
                so our technical team can assist
                you with your LMS issue.
              </p>

            </div>

            {/* Student Name */}

            <div className="bi-support-field">

              <label htmlFor="bi-student-name">
                Student Name
              </label>

              <input
                id="bi-student-name"
                type="text"
                value={studentName || 'Student'}
                readOnly
              />

            </div>

            {/* Username */}

            <div className="bi-support-field">

              <label htmlFor="bi-support-username">
                LMS Username <span>*</span>
              </label>

              <input
                id="bi-support-username"
                type="text"
                value={supportUsername}
                onChange={(e) =>
                  setSupportUsername(e.target.value)
                }
                placeholder="Enter your LMS username"
                autoComplete="username"
                maxLength={150}
                required
              />

            </div>

            {/* Account Verification Information */}

            <div className="bi-support-verification">

              <strong>
                🔒 Account Verification
              </strong>

              <p>
                We require your registered username
                to identify your LMS account,
                cross-check the actual issue and
                verify whether it has been resolved
                for your convenience.
                Please do not share your password or OTP.
              </p>

            </div>

            {/* Batch */}

            <div className="bi-support-field">

              <label htmlFor="bi-support-batch">
                Your Batch <span>*</span>
              </label>

              <input
                id="bi-support-batch"
                type="text"
                value={supportBatch}
                onChange={(e) =>
                  setSupportBatch(e.target.value)
                }
                placeholder="e.g. November 2026 / Batch 12"
                maxLength={100}
                required
              />

            </div>

            {/* Issue Category Dropdown */}

            <div className="bi-support-field">

              <label htmlFor="bi-support-category">
                Issue Category <span>*</span>
              </label>

              <select
                id="bi-support-category"
                value={supportCategory}
                onChange={(e) =>
                  setSupportCategory(e.target.value)
                }
                required
              >

                <option value="">
                  Select your issue
                </option>

                {categories.map((item) => (

                  <option
                    key={item}
                    value={item}
                  >
                    {item}
                  </option>

                ))}

              </select>

            </div>

            {/* Issue Description */}

            <div className="bi-support-field">

              <label htmlFor="bi-support-description">
                Describe Your Issue <span>*</span>
              </label>

              <textarea
                id="bi-support-description"
                value={supportDescription}
                onChange={(e) =>
                  setSupportDescription(e.target.value)
                }
                placeholder="Please explain the issue you are facing in detail..."
                rows={4}
                maxLength={1500}
                required
              />

              <small className="bi-support-count">
                {supportDescription.length}/1500
              </small>

            </div>

            {/* Account Investigation Consent */}

            <label className="bi-support-consent">

              <input
                type="checkbox"
                checked={supportConsent}
                onChange={(e) =>
                  setSupportConsent(e.target.checked)
                }
                required
              />

              <span>
                I authorise the Brit Institute
                technical support team to
                investigate my LMS account
                and verify the reported issue.
              </span>

            </label>

            {/* Error Message */}

            {formError && (

              <div
                className="bi-support-error"
                role="alert"
              >
                {formError}
              </div>

            )}

            {/* Continue to WhatsApp */}

            <button
              type="submit"
              className="bi-support-submit"
            >

              <WhatsAppIcon size={22} />

              Continue to WhatsApp

            </button>

            <p className="bi-support-note">
              Your request will open in WhatsApp.
              Press Send to contact our support team.
            </p>

            {/* Back to Chatbot */}

            <button
              type="button"
              className="bi-support-back"
              onClick={handleBackToChat}
            >
              ← Back to Chatbot
            </button>

          </form>

          {/* Form Footer */}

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

      {/* ORIGINAL FLOATING WHATSAPP BUTTON */}
      {/* This section is always rendered */}

      <div className="bi-whatsapp-floating" {...floatingDrag}>

        {!isOpen && (

          <button
            type="button"
            className="bi-whatsapp-label"
            onClick={() => {

              setShowSupportForm(false);
              setIsOpen(true);

            }}
          >
            Need Help?
          </button>

        )}

        <button
          type="button"
          className="bi-whatsapp-button"
          onClick={handleToggle}
          aria-label={
            isOpen
              ? 'Close support'
              : 'Open WhatsApp support'
          }
          aria-expanded={isOpen}
        >

          <WhatsAppIcon size={35} />

        </button>

      </div>

    </div>,

    document.body

  );
};

// Original WhatsApp SVG Logo

const WhatsAppIcon = ({
  size = 24,
}: {
  size?: number;
}) => (

  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >

    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.298-.018-.459.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.297-.497.099-.2.05-.373-.025-.522-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.095 3.2 5.076 4.487.709.306 1.262.489 1.693.625.712.227 1.358.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347M12.05 21.785h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.265c.002-5.45 4.437-9.884 9.888-9.884a9.825 9.825 0 016.988 2.896 9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>

  </svg>

);

export default WhatsAppSupport;
