'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import {
  HiPaperAirplane,
  HiPlus,
  HiChatBubbleLeftRight,
  HiUser,
  HiExclamationCircle,
  HiArrowPath,
  HiSparkles,
  HiBookOpen,
  HiLightBulb,
  HiBolt,
} from 'react-icons/hi2'
import { RiRobot2Line } from 'react-icons/ri'

// ============================================================
// CONSTANTS
// ============================================================

const AGENT_ID = '699b66d88e7da3b272b01aa5'
const AGENT_NAME = 'Chatbot Agent'

// ============================================================
// TYPES
// ============================================================

interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'error'
  content: string
  timestamp: string
  retryMessage?: string
}

// ============================================================
// THEME VARS (Minimal White)
// ============================================================

const THEME_VARS = {
  '--background': '0 0% 100%',
  '--foreground': '0 0% 9%',
  '--card': '0 0% 99%',
  '--card-foreground': '0 0% 9%',
  '--primary': '0 0% 9%',
  '--primary-foreground': '0 0% 98%',
  '--secondary': '0 0% 96%',
  '--secondary-foreground': '0 0% 9%',
  '--muted': '0 0% 94%',
  '--muted-foreground': '0 0% 45%',
  '--accent': '0 0% 92%',
  '--accent-foreground': '0 0% 9%',
  '--destructive': '0 84% 60%',
  '--destructive-foreground': '0 0% 98%',
  '--border': '0 0% 90%',
  '--input': '0 0% 85%',
  '--ring': '0 0% 9%',
} as React.CSSProperties

// ============================================================
// HELPERS
// ============================================================

function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
}

function formatTime(isoString: string): string {
  try {
    const d = new Date(isoString)
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  } catch {
    return ''
  }
}

// ============================================================
// MARKDOWN RENDERER
// ============================================================

function formatInline(text: string): React.ReactNode {
  if (!text) return text
  // Handle inline code
  const codeSegments = text.split(/`([^`]+)`/g)
  const processed: React.ReactNode[] = []

  codeSegments.forEach((segment, idx) => {
    if (idx % 2 === 1) {
      processed.push(
        <code key={`c-${idx}`} className="px-1.5 py-0.5 rounded bg-muted text-foreground font-mono text-xs">
          {segment}
        </code>
      )
    } else {
      // Handle bold **text**
      const boldParts = segment.split(/\*\*(.*?)\*\*/g)
      boldParts.forEach((part, bIdx) => {
        if (bIdx % 2 === 1) {
          processed.push(
            <strong key={`b-${idx}-${bIdx}`} className="font-semibold">
              {formatItalic(part)}
            </strong>
          )
        } else {
          processed.push(
            <React.Fragment key={`t-${idx}-${bIdx}`}>
              {formatItalic(part)}
            </React.Fragment>
          )
        }
      })
    }
  })

  return <>{processed}</>
}

function formatItalic(text: string): React.ReactNode {
  if (!text) return text
  const parts = text.split(/\*(.*?)\*/g)
  if (parts.length === 1) return text
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <em key={i} className="italic">
            {part}
          </em>
        ) : (
          part
        )
      )}
    </>
  )
}

function renderMarkdown(text: string): React.ReactNode {
  if (!text) return null

  const lines = text.split('\n')
  const elements: React.ReactNode[] = []
  let inCodeBlock = false
  let codeBlockLines: string[] = []
  let codeBlockLang = ''

  lines.forEach((line, i) => {
    // Code block detection
    if (line.startsWith('```')) {
      if (!inCodeBlock) {
        inCodeBlock = true
        codeBlockLang = line.slice(3).trim()
        codeBlockLines = []
      } else {
        inCodeBlock = false
        elements.push(
          <div key={`codeblock-${i}`} className="my-2 rounded-lg overflow-hidden border border-border">
            {codeBlockLang && (
              <div className="bg-muted px-3 py-1 text-xs text-muted-foreground font-mono">
                {codeBlockLang}
              </div>
            )}
            <pre className="bg-muted/50 p-3 overflow-x-auto">
              <code className="text-xs font-mono text-foreground leading-relaxed">
                {codeBlockLines.join('\n')}
              </code>
            </pre>
          </div>
        )
        codeBlockLines = []
        codeBlockLang = ''
      }
      return
    }

    if (inCodeBlock) {
      codeBlockLines.push(line)
      return
    }

    // Headings
    if (line.startsWith('### ')) {
      elements.push(
        <h4 key={i} className="font-semibold text-sm mt-3 mb-1 text-foreground">
          {formatInline(line.slice(4))}
        </h4>
      )
      return
    }
    if (line.startsWith('## ')) {
      elements.push(
        <h3 key={i} className="font-semibold text-base mt-3 mb-1 text-foreground">
          {formatInline(line.slice(3))}
        </h3>
      )
      return
    }
    if (line.startsWith('# ')) {
      elements.push(
        <h2 key={i} className="font-bold text-lg mt-4 mb-2 text-foreground">
          {formatInline(line.slice(2))}
        </h2>
      )
      return
    }

    // Bullet lists
    if (line.startsWith('- ') || line.startsWith('* ')) {
      elements.push(
        <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
          {formatInline(line.slice(2))}
        </li>
      )
      return
    }

    // Numbered lists
    if (/^\d+\.\s/.test(line)) {
      elements.push(
        <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
          {formatInline(line.replace(/^\d+\.\s/, ''))}
        </li>
      )
      return
    }

    // Empty lines
    if (!line.trim()) {
      elements.push(<div key={i} className="h-1.5" />)
      return
    }

    // Regular paragraph
    elements.push(
      <p key={i} className="text-sm leading-relaxed">
        {formatInline(line)}
      </p>
    )
  })

  // Handle unclosed code block
  if (inCodeBlock && codeBlockLines.length > 0) {
    elements.push(
      <pre key="unclosed-code" className="bg-muted/50 p-3 rounded-lg overflow-x-auto my-2 border border-border">
        <code className="text-xs font-mono text-foreground leading-relaxed">
          {codeBlockLines.join('\n')}
        </code>
      </pre>
    )
  }

  return <div className="space-y-1">{elements}</div>
}

// ============================================================
// SAMPLE DATA
// ============================================================

function getSampleMessages(): ChatMessage[] {
  const now = new Date()
  const t1 = new Date(now.getTime() - 5 * 60000).toISOString()
  const t2 = new Date(now.getTime() - 4 * 60000).toISOString()
  const t3 = new Date(now.getTime() - 3 * 60000).toISOString()
  const t4 = new Date(now.getTime() - 2 * 60000).toISOString()
  const t5 = new Date(now.getTime() - 1 * 60000).toISOString()
  const t6 = now.toISOString()

  return [
    {
      id: 'sample-1',
      role: 'user',
      content: 'What is machine learning?',
      timestamp: t1,
    },
    {
      id: 'sample-2',
      role: 'assistant',
      content:
        '**Machine learning** is a subset of artificial intelligence (AI) that enables systems to learn and improve from experience without being explicitly programmed.\n\nHere are the main types:\n\n1. **Supervised Learning** - The model learns from labeled training data\n2. **Unsupervised Learning** - The model finds patterns in unlabeled data\n3. **Reinforcement Learning** - The model learns through trial and error with rewards\n\nMachine learning is used in many applications including:\n- Image and speech recognition\n- Natural language processing\n- Recommendation systems\n- Autonomous vehicles',
      timestamp: t2,
    },
    {
      id: 'sample-3',
      role: 'user',
      content: 'Can you give me a simple Python example?',
      timestamp: t3,
    },
    {
      id: 'sample-4',
      role: 'assistant',
      content:
        'Sure! Here is a simple example using `scikit-learn` for a classification task:\n\n```python\nfrom sklearn.datasets import load_iris\nfrom sklearn.model_selection import train_test_split\nfrom sklearn.ensemble import RandomForestClassifier\n\n# Load dataset\niris = load_iris()\nX_train, X_test, y_train, y_test = train_test_split(\n    iris.data, iris.target, test_size=0.2\n)\n\n# Train model\nmodel = RandomForestClassifier(n_estimators=100)\nmodel.fit(X_train, y_train)\n\n# Evaluate\naccuracy = model.score(X_test, y_test)\nprint(f"Accuracy: {accuracy:.2f}")\n```\n\nThis trains a *Random Forest* classifier on the Iris dataset and prints the accuracy. It is one of the simplest ways to get started!',
      timestamp: t4,
    },
    {
      id: 'sample-5',
      role: 'user',
      content: 'Thanks! What are some good resources to learn more?',
      timestamp: t5,
    },
    {
      id: 'sample-6',
      role: 'assistant',
      content:
        'Here are some excellent resources to deepen your machine learning knowledge:\n\n### Free Courses\n- **Andrew Ng\'s Machine Learning** on Coursera\n- **fast.ai** - Practical deep learning for coders\n- **Google\'s Machine Learning Crash Course**\n\n### Books\n- *Hands-On Machine Learning* by Aurelien Geron\n- *Pattern Recognition and Machine Learning* by Christopher Bishop\n\n### Practice Platforms\n- **Kaggle** - Competitions and datasets\n- **Google Colab** - Free GPU notebooks\n\nI recommend starting with Andrew Ng\'s course if you are a beginner. It provides a solid mathematical foundation while remaining accessible.',
      timestamp: t6,
    },
  ]
}

// ============================================================
// SUB-COMPONENTS (defined as functions, not exported)
// ============================================================

function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 px-4 md:px-6">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
        <RiRobot2Line className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="bg-card border border-border rounded-2xl rounded-tl-md px-4 py-3 shadow-sm">
        <div className="flex gap-1.5 items-center h-5">
          <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  )
}

function WelcomeScreen({ onSuggestionClick }: { onSuggestionClick: (text: string) => void }) {
  const suggestions = [
    { label: 'Explain quantum computing', icon: HiSparkles },
    { label: 'Write a short poem', icon: HiBookOpen },
    { label: 'Tips for productivity', icon: HiLightBulb },
  ]

  return (
    <div className="flex-1 flex items-center justify-center px-4">
      <div className="text-center max-w-md w-full">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-primary flex items-center justify-center mb-6 shadow-md">
          <HiChatBubbleLeftRight className="w-8 h-8 text-primary-foreground" />
        </div>
        <h2 className="text-2xl font-semibold font-serif tracking-tight mb-2 text-foreground">
          Welcome to Chatbot
        </h2>
        <p className="text-muted-foreground text-sm mb-8 leading-relaxed">
          Ask me anything. I am here to help with questions, creative tasks, analysis, and more.
        </p>
        <div className="flex flex-col gap-3">
          {suggestions.map((s) => {
            const IconComp = s.icon
            return (
              <button
                key={s.label}
                onClick={() => onSuggestionClick(s.label)}
                className="flex items-center gap-3 px-4 py-3 rounded-xl border border-border bg-card hover:bg-accent transition-all duration-200 text-left group shadow-sm hover:shadow-md"
              >
                <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0 group-hover:bg-primary group-hover:text-primary-foreground transition-colors duration-200">
                  <IconComp className="w-4 h-4" />
                </div>
                <span className="text-sm text-foreground font-medium">{s.label}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function MessageBubble({
  message,
  onRetry,
}: {
  message: ChatMessage
  onRetry?: (retryMsg: string) => void
}) {
  const isUser = message.role === 'user'
  const isError = message.role === 'error'

  if (isError) {
    return (
      <div className="flex items-start gap-3 px-4 md:px-6">
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-destructive/10 flex items-center justify-center">
          <HiExclamationCircle className="w-4 h-4 text-destructive" />
        </div>
        <div className="bg-destructive/5 border border-destructive/20 rounded-2xl rounded-tl-md px-4 py-3 max-w-[85%] md:max-w-[70%]">
          <p className="text-sm text-destructive mb-2">{message.content}</p>
          {message.retryMessage && onRetry && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onRetry(message.retryMessage!)}
              className="h-7 text-xs border-destructive/30 text-destructive hover:bg-destructive/10"
            >
              <HiArrowPath className="w-3 h-3 mr-1.5" />
              Retry
            </Button>
          )}
          <span className="block text-xs text-muted-foreground mt-1.5">{formatTime(message.timestamp)}</span>
        </div>
      </div>
    )
  }

  if (isUser) {
    return (
      <div className="flex items-start gap-3 px-4 md:px-6 justify-end">
        <div className="bg-primary text-primary-foreground rounded-2xl rounded-tr-md px-4 py-3 max-w-[85%] md:max-w-[70%] shadow-sm">
          <p className="text-sm whitespace-pre-wrap leading-relaxed">{message.content}</p>
          <span className="block text-xs opacity-60 mt-1.5 text-right">{formatTime(message.timestamp)}</span>
        </div>
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary flex items-center justify-center">
          <HiUser className="w-4 h-4 text-primary-foreground" />
        </div>
      </div>
    )
  }

  // Assistant message
  return (
    <div className="flex items-start gap-3 px-4 md:px-6">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
        <RiRobot2Line className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="bg-card border border-border rounded-2xl rounded-tl-md px-4 py-3 max-w-[85%] md:max-w-[70%] shadow-sm">
        <div className="text-foreground">{renderMarkdown(message.content)}</div>
        <span className="block text-xs text-muted-foreground mt-2">{formatTime(message.timestamp)}</span>
      </div>
    </div>
  )
}

function AgentInfoBar({ activeAgentId }: { activeAgentId: string | null }) {
  return (
    <div className="px-4 md:px-6 py-3 border-t border-border bg-card/50">
      <div className="flex items-center gap-2">
        <HiBolt className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-xs text-muted-foreground font-medium">Powered by</span>
        <Badge variant="secondary" className="text-xs font-mono px-2 py-0.5">
          {AGENT_NAME}
        </Badge>
        {activeAgentId && (
          <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
            Processing
          </span>
        )}
      </div>
    </div>
  )
}

// ============================================================
// ERROR BOUNDARY
// ============================================================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================
// MAIN PAGE
// ============================================================

export default function Page() {
  // State
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [sessionId, setSessionId] = useState(() => generateId())
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [showSample, setShowSample] = useState(false)

  // Refs
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Auto-scroll on new messages or loading change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, loading])

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      const scrollHeight = textareaRef.current.scrollHeight
      const maxHeight = 4 * 24 // ~4 lines
      textareaRef.current.style.height = Math.min(scrollHeight, maxHeight) + 'px'
    }
  }, [input])

  // Determine which messages to display
  const displayMessages = showSample && messages.length === 0 ? getSampleMessages() : messages

  // Send message handler
  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (!trimmed || loading) return

      // Add user message
      const userMessage: ChatMessage = {
        id: generateId(),
        role: 'user',
        content: trimmed,
        timestamp: new Date().toISOString(),
      }

      setMessages((prev) => [...prev, userMessage])
      setInput('')
      setLoading(true)
      setActiveAgentId(AGENT_ID)

      try {
        const result = await callAIAgent(trimmed, AGENT_ID, {
          session_id: sessionId,
        })

        if (result.success) {
          const botReply =
            result?.response?.result?.response ??
            result?.response?.message ??
            'I received your message but could not generate a response.'

          const assistantMessage: ChatMessage = {
            id: generateId(),
            role: 'assistant',
            content: typeof botReply === 'string' ? botReply : JSON.stringify(botReply),
            timestamp: new Date().toISOString(),
          }

          setMessages((prev) => [...prev, assistantMessage])
        } else {
          const errorMsg =
            result?.error ?? result?.response?.message ?? 'Something went wrong. Please try again.'

          const errorMessage: ChatMessage = {
            id: generateId(),
            role: 'error',
            content: errorMsg,
            timestamp: new Date().toISOString(),
            retryMessage: trimmed,
          }

          setMessages((prev) => [...prev, errorMessage])
        }
      } catch (err) {
        const errorMessage: ChatMessage = {
          id: generateId(),
          role: 'error',
          content: err instanceof Error ? err.message : 'A network error occurred.',
          timestamp: new Date().toISOString(),
          retryMessage: trimmed,
        }

        setMessages((prev) => [...prev, errorMessage])
      } finally {
        setLoading(false)
        setActiveAgentId(null)
      }
    },
    [loading, sessionId]
  )

  // Retry handler
  const handleRetry = useCallback(
    (retryMsg: string) => {
      sendMessage(retryMsg)
    },
    [sendMessage]
  )

  // New chat handler
  const handleNewChat = useCallback(() => {
    setMessages([])
    setSessionId(generateId())
    setInput('')
    setLoading(false)
    setActiveAgentId(null)
  }, [])

  // Handle suggestion click
  const handleSuggestionClick = useCallback(
    (text: string) => {
      if (showSample) {
        setShowSample(false)
      }
      sendMessage(text)
    },
    [sendMessage, showSample]
  )

  // Handle key down
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(input)
    }
  }

  return (
    <ErrorBoundary>
      <div style={THEME_VARS} className="min-h-screen bg-background text-foreground flex flex-col" >
        {/* Subtle gradient background */}
        <div className="fixed inset-0 pointer-events-none" style={{ background: 'linear-gradient(135deg, hsl(0 0% 99%) 0%, hsl(210 10% 98%) 35%, hsl(0 0% 98%) 70%, hsl(220 8% 99%) 100%)' }} />

        {/* HEADER */}
        <header className="relative z-10 flex items-center justify-between px-4 md:px-6 py-3 border-b border-border bg-background/80 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shadow-sm">
              <HiChatBubbleLeftRight className="w-5 h-5 text-primary-foreground" />
            </div>
            <h1 className="text-lg font-semibold font-serif tracking-tight text-foreground">
              Chatbot
            </h1>
          </div>
          <div className="flex items-center gap-3">
            {/* Sample Data Toggle */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground font-medium">Sample Data</span>
              <Switch
                checked={showSample}
                onCheckedChange={(checked) => {
                  setShowSample(checked)
                  if (checked && messages.length > 0) {
                    // If there are real messages, sample toggle just toggles state
                  }
                }}
              />
            </div>
            <div className="w-px h-6 bg-border" />
            <Button
              variant="ghost"
              size="sm"
              onClick={handleNewChat}
              className="h-9 w-9 p-0 hover:bg-accent"
              title="New Chat"
            >
              <HiPlus className="w-5 h-5" />
            </Button>
          </div>
        </header>

        {/* MESSAGES AREA */}
        <div className="relative z-10 flex-1 flex flex-col min-h-0">
          {displayMessages.length === 0 ? (
            <WelcomeScreen onSuggestionClick={handleSuggestionClick} />
          ) : (
            <div ref={scrollRef} className="flex-1 overflow-y-auto py-6 space-y-5">
              {displayMessages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} onRetry={handleRetry} />
              ))}
              {loading && <TypingIndicator />}
              {/* Scroll anchor */}
              <div className="h-1" />
            </div>
          )}
        </div>

        {/* AGENT INFO */}
        <div className="relative z-10">
          <AgentInfoBar activeAgentId={activeAgentId} />
        </div>

        {/* INPUT BAR */}
        <div className="relative z-10 border-t border-border bg-background/80 backdrop-blur-xl px-4 md:px-6 py-3">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-3 bg-card border border-border rounded-2xl px-4 py-2 shadow-sm focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1 transition-shadow duration-200">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a message..."
                rows={1}
                disabled={loading}
                className="flex-1 bg-transparent resize-none outline-none text-sm text-foreground placeholder:text-muted-foreground leading-6 max-h-24 py-1"
                style={{ letterSpacing: '-0.01em', lineHeight: '1.55' }}
              />
              <Button
                size="sm"
                onClick={() => sendMessage(input)}
                disabled={!input.trim() || loading}
                className="h-9 w-9 p-0 rounded-xl flex-shrink-0 mb-0.5"
              >
                <HiPaperAirplane className="w-4 h-4" />
              </Button>
            </div>
            <p className="text-center text-xs text-muted-foreground mt-2">
              Press Enter to send, Shift+Enter for new line
            </p>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
