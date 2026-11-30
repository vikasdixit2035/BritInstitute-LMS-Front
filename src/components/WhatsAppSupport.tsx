
// import { useState } from 'react';
// import { createPortal } from 'react-dom';
// import './WhatsAppSupport.css';


// interface WhatsAppSupportProps {
//   studentName?: string;
//   studentId?: string;
//   batch?: string;
// }

// const WhatsAppSupport = ({
//   studentName,
//   studentId,
//   batch,
// }: WhatsAppSupportProps) => {
//   const [isOpen, setIsOpen] = useState(false);
//   const [category, setCategory] = useState('');
//   const [issue, setIssue] = useState('');

//   const phoneNumber = '447445115863';

//   const categories = [
//     'Technical Issue',
//     'Login Issue',
//     'Live Class Issue',
//     'Recorded Lecture Issue',
//     'Attendance Issue',
//     'Assignment Issue',
//     'Course Related Query',
//     'Payment Issue',
//     'Certification Query',
//     'Placement Support',
//     'Other',
//   ];

//   const handleWhatsApp = () => {
//     if (!category || !issue.trim()) {
//       alert('Please select a category and describe your issue.');
//       return;
//     }

//     const message = [
//       '*Brit Institute - Student Support*',
//       '',
//       'Hello Support Team,',
//       '',
//       'I need assistance with my LMS.',
//       '',
//       `*Student Name:* ${studentName || 'Not provided'}`,
//       `*Student ID:* ${studentId || 'Not provided'}`,
//       `*Batch:* ${batch || 'Not provided'}`,
//       `*Issue Category:* ${category}`,
//       '',
//       '*Issue Description:*',
//       issue.trim(),
//       '',
//       'Please help me resolve this issue.',
//       '',
//       'Thank you.',
//     ].join('\n');

//     const whatsappURL =
//       `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;

//     window.open(
//       whatsappURL,
//       '_blank',
//       'noopener,noreferrer'
//     );
//   };

//   return createPortal(
//     <div className="bi-whatsapp-container">

//       {isOpen && (
//         <div className="bi-whatsapp-popup">

//           {/* Header */}
//           <div className="bi-whatsapp-header">

//             <div className="bi-whatsapp-header-info">
//               <WhatsAppIcon size={32} />

//               <div>
//                 <h3>Brit Institute Support</h3>
//                 <p>Student Help Desk</p>
//               </div>
//             </div>

//             <button
//               type="button"
//               className="bi-whatsapp-close"
//               onClick={() => setIsOpen(false)}
//               aria-label="Close support"
//             >
//               ×
//             </button>

//           </div>

//           {/* Welcome Message */}
//           <div className="bi-whatsapp-welcome">

//             <div className="bi-whatsapp-bubble">
//               <strong>
//                 👋 Hello {studentName || 'Student'}!
//               </strong>

//               <p>
//                 Welcome to Brit Institute Student Support.
//                 How can we help you today?
//               </p>
//             </div>

//           </div>

//           {/* Support Form */}
//           <div className="bi-whatsapp-form">

//             <label htmlFor="bi-support-category">
//               Select Issue Category
//             </label>

//             <select
//               id="bi-support-category"
//               value={category}
//               onChange={(e) => setCategory(e.target.value)}
//             >
//               <option value="">
//                 Select your issue
//               </option>

//               {categories.map((item) => (
//                 <option key={item} value={item}>
//                   {item}
//                 </option>
//               ))}
//             </select>

//             <label htmlFor="bi-support-description">
//               Describe Your Issue
//             </label>

//             <textarea
//               id="bi-support-description"
//               value={issue}
//               onChange={(e) => setIssue(e.target.value)}
//               placeholder="Please explain the issue you are facing..."
//               rows={4}
//               maxLength={1500}
//             />

//             <span className="bi-whatsapp-count">
//               {issue.length}/1500
//             </span>

//             <button
//               type="button"
//               className="bi-whatsapp-send"
//               onClick={handleWhatsApp}
//               disabled={!category || !issue.trim()}
//             >
//               <WhatsAppIcon size={22} />
//               Continue to WhatsApp
//             </button>

//             <p className="bi-whatsapp-note">
//               Your message will open in WhatsApp.
//               Press Send to contact our support team.
//             </p>

//             <p className="bi-whatsapp-note">
//               Please do not share passwords, OTPs
//               or payment card details.
//             </p>

//           </div>

//           {/* Footer */}
//           <div className="bi-whatsapp-footer">
//             <p>Powered by Brit Institute</p>

//             <a
//               href="https://britinstitute.uk"
//               target="_blank"
//               rel="noopener noreferrer"
//             >
//               britinstitute.uk
//             </a>
//           </div>

//         </div>
//       )}

//       {/* Floating Button */}
//       <div className="bi-whatsapp-floating">

//         {!isOpen && (
//           <button
//             type="button"
//             className="bi-whatsapp-label"
//             onClick={() => setIsOpen(true)}
//           >
//             Need Help?
//           </button>
//         )}

//         <button
//           type="button"
//           className="bi-whatsapp-button"
//           onClick={() => setIsOpen((prev) => !prev)}
//           aria-label={
//             isOpen ? 'Close support' : 'Open WhatsApp support'
//           }
//           aria-expanded={isOpen}
//         >
//           {isOpen ? (
//             <span>×</span>
//           ) : (
//             <WhatsAppIcon size={35} />
//           )}
//         </button>

//       </div>

//     </div>,
//     document.body
//   );
// };

// const WhatsAppIcon = ({ size = 24 }: { size?: number }) => (
//   <svg
//     xmlns="http://www.w3.org/2000/svg"
//     width={size}
//     height={size}
//     viewBox="0 0 24 24"
//     fill="currentColor"
//     aria-hidden="true"
//   >
//     <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.297-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.095 3.2 5.076 4.487.709.306 1.262.489 1.693.625.712.227 1.358.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347M12.05 21.785h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.265c.002-5.45 4.437-9.884 9.888-9.884a9.825 9.825 0 016.988 2.896 9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
//   </svg>
// );

// export default WhatsAppSupport;



import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { chatbotAPI } from '../api';
import './WhatsAppSupport.css';

interface WhatsAppSupportProps {
  studentName?: string;
  studentId?: string;
  batch?: string;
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

const WhatsAppSupport = ({
  studentName,
  studentId,
  batch,
}: WhatsAppSupportProps) => {

  const [isOpen, setIsOpen] = useState(false);
  const [category, setCategory] = useState('');
  const [issue, setIssue] = useState('');
  const [loading, setLoading] = useState(false);

  const welcomeMessage = (): ChatMessage => ({
    role: 'assistant',
    content:
      `👋 Hello ${studentName || 'Student'}!\n\n` +
      'Welcome to Brit Institute Student Support.\n\n' +
      'I am your automated support assistant. ' +
      'Select an issue below or type your question.',
  });

  const [messages, setMessages] = useState<ChatMessage[]>([
    welcomeMessage(),
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const sendingRef = useRef(false);

  const phoneNumber = '447445115863';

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

  // Automatically scroll to latest message
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [messages, loading, isOpen]);

  // Send question to chatbot API
  const handleSend = async (
    customQuestion?: string
  ) => {

    const question = (
      customQuestion || issue
    ).trim();

    if (
      !question ||
      sendingRef.current
    ) {
      return;
    }

    sendingRef.current = true;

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

      const formattedQuestion = category
        ? `Category: ${category}\nQuestion: ${question}`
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

    } catch (error) {

      console.error(
        'Chatbot request failed'
      );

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

  // Connect with human support on WhatsApp
  const handleWhatsApp = () => {

    const recentQuestions = messages
      .filter(
        (message) =>
          message.role === 'user'
      )
      .slice(-5)
      .map(
        (message, index) =>
          `${index + 1}. ${message.content}`
      )
      .join('\n');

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
      `*Issue Category:* ${category || 'General Support'}`,
      '',
      '*Issue Description:*',
      [
        recentQuestions,
        issue.trim(),
      ]
        .filter(Boolean)
        .join('\n')
        .slice(0, 1500) ||
        'I need assistance with my LMS.',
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

      {isOpen && (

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
              onClick={() => setIsOpen(false)}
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

                {/* Quick Feedback Buttons */}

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

      {/* Floating WhatsApp Button */}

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
          onClick={() =>
            setIsOpen((prev) => !prev)
          }
          aria-label={
            isOpen
              ? 'Close support'
              : 'Open chatbot support'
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

    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.297-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.095 3.2 5.076 4.487.709.306 1.262.489 1.693.625.712.227 1.358.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347M12.05 21.785h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.265c.002-5.45 4.437-9.884 9.888-9.884a9.825 9.825 0 016.988 2.896 9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>

  </svg>

);

export default WhatsAppSupport;
