import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Dot, MessageCircleHeart, Sparkles } from 'lucide-react';
import CrisisModal from '../components/CrisisModal';
import api from '../services/api';

const emotionOptions = ['Anxious', 'Overwhelmed', 'Burned Out', 'Stressed', 'Lonely'];

export default function AIChat() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'ai',
      text: 'Hi, I’m here to listen. What has been weighing on your mind today?',
    },
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [activeEmotion, setActiveEmotion] = useState('Calm');
  const [showCrisisModal, setShowCrisisModal] = useState(false);
  const [crisisData, setCrisisData] = useState(null);
  const [isClearingHistory, setIsClearingHistory] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const response = await api.get('/chat/history');
        if (response.data.length > 0) {
          setMessages(response.data);
        }
      } catch (error) {
        console.error('Chat history fetch failed:', error);
        setErrorMessage('Your previous conversation could not be loaded. You can still start a new conversation.');
      } finally {
        setIsLoadingHistory(false);
      }
    };

    loadHistory();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || isTyping || isLoadingHistory) return;

    const userMessage = {
      id: Date.now(),
      sender: 'user',
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);
    setErrorMessage('');

    try {
      const response = await api.post('/chat/message', {
        message: trimmed,
      });

      const payload = response.data;

      if (payload.crisis_detected) {
        setCrisisData(payload.emergency_data);
        setShowCrisisModal(true);
      }

      setActiveEmotion(payload.emotion || 'Calm');

      const aiMessage = {
        id: Date.now() + 1,
        sender: 'ai',
        text: payload.response || 'I’m here to help you through this.',
      };

      setMessages((prev) => [...prev, aiMessage]);
    } catch (error) {
      const status = error.response?.status;
      const aiMessage = {
        id: Date.now() + 1,
        sender: 'ai',
        text:
          status === 503
            ? 'The wellness assistant is temporarily unavailable. Your message is still here; please try again shortly.'
            : 'I’m sorry, I’m having trouble responding right now. Please try again in a moment.',
      };
      setMessages((prev) => [...prev, aiMessage]);
      setErrorMessage(
        status === 429
          ? 'You have sent several messages quickly. Please pause for a moment before trying again.'
          : 'We could not complete that message. Please try again when you are ready.',
      );
    } finally {
      setIsTyping(false);
    }
  };

  const handleQuickEmotion = (emotion) => {
    setInput(emotion);
    setActiveEmotion(emotion);
  };

  const clearHistory = async () => {
    if (isClearingHistory || !window.confirm('Delete your entire wellness chat history? This cannot be undone.')) {
      return;
    }

    setIsClearingHistory(true);
    setErrorMessage('');
    try {
      await api.delete('/chat/history');
      setMessages([]);
      setActiveEmotion('Calm');
    } catch (error) {
      console.error('Chat history deletion failed:', error);
      setErrorMessage('Your chat history could not be deleted. Please try again.');
    } finally {
      setIsClearingHistory(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-6 text-white md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="glass-panel rounded-[30px] border border-slate-700/60 p-4 md:p-6">
          <header className="mb-6 flex flex-col gap-4 border-b border-slate-700/60 pb-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-violet-500">
                <MessageCircleHeart className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-slate-300">MindCampus AI Companion</p>
                <h1 className="text-2xl font-bold">Wellness Chat</h1>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-200" aria-live="polite">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                {activeEmotion}
              </div>
              <button
                type="button"
                onClick={clearHistory}
                disabled={isClearingHistory || isLoadingHistory || isTyping}
                className="rounded-full border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-red-400/60 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isClearingHistory ? 'Deleting...' : 'Delete history'}
              </button>
            </div>
          </header>

          <p className="mb-5 text-xs leading-5 text-slate-400">
            This AI companion offers general emotional support, not diagnosis or emergency care. If you may be in immediate danger, use the emergency options.
          </p>

          {errorMessage && (
            <div className="mb-5 flex items-start justify-between gap-4 rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100" role="alert">
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() => setErrorMessage('')}
                className="shrink-0 font-semibold text-amber-200 underline"
                aria-label="Dismiss notification"
              >
                Dismiss
              </button>
            </div>
          )}

          <section className="mb-6">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium text-slate-300">
              <Sparkles className="h-4 w-4 text-violet-400" />
              Quick emotion selector
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
              {emotionOptions.map((emotion) => (
                <button
                  key={emotion}
                  type="button"
                  onClick={() => handleQuickEmotion(emotion)}
                  className="whitespace-nowrap rounded-full border border-slate-700 bg-slate-800/80 px-4 py-2 text-sm text-slate-100 transition hover:border-violet-400 hover:bg-violet-500/10"
                >
                  {emotion}
                </button>
              ))}
            </div>
          </section>

          <main
            className="mb-6 h-[520px] space-y-4 overflow-y-auto rounded-3xl border border-slate-700/60 bg-slate-900/60 p-4 md:p-5"
            aria-label="Conversation"
            aria-live="polite"
          >
            {isLoadingHistory && (
              <div className="rounded-2xl border border-slate-700 bg-slate-800/70 px-4 py-3 text-sm text-slate-300" role="status">
                Loading your conversation...
              </div>
            )}

            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={[
                    'max-w-[80%] whitespace-pre-line rounded-2xl px-4 py-3 text-sm leading-6 shadow-lg',
                    message.sender === 'user'
                      ? 'bg-gradient-to-r from-blue-500 to-violet-500 text-white'
                      : 'border border-slate-700 bg-slate-800 text-slate-100',
                  ].join(' ')}
                >
                  {message.text}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex justify-start" role="status" aria-label="The assistant is typing">
                <div className="flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm text-slate-300">
                  <span className="flex gap-1">
                    <Dot className="h-4 w-4 animate-bounce" />
                    <Dot className="h-4 w-4 animate-bounce [animation-delay:120ms]" />
                    <Dot className="h-4 w-4 animate-bounce [animation-delay:220ms]" />
                  </span>
                  Thinking...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </main>

          <div className="rounded-2xl border border-slate-700 bg-slate-900/80 p-3">
            <div className="flex items-center gap-3">
            <input
              type="text"
              value={input}
              maxLength={4000}
              disabled={isLoadingHistory || isTyping}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Share what’s on your mind..."
              aria-label="Message the wellness assistant"
              className="flex-1 border-0 bg-transparent px-2 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={sendMessage}
              disabled={!input.trim() || isLoadingHistory || isTyping}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-violet-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isTyping ? 'Sending...' : 'Send'}
              <ArrowUp className="h-4 w-4" />
            </button>
            </div>
            <div className="mt-2 text-right text-xs text-slate-500" aria-live="polite">
              {input.length}/4000
            </div>
          </div>
        </div>
      </div>

      <CrisisModal
        isOpen={showCrisisModal}
        crisisData={crisisData}
        onClose={() => setShowCrisisModal(false)}
      />
    </div>
  );
}
