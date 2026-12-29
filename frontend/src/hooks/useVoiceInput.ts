import * as React from 'react'
import { useUiStore } from '@/store/uiStore'

interface SpeechRecognitionAlternativeLike {
  readonly transcript: string
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean
  readonly length: number
  [index: number]: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionResultListLike {
  readonly length: number
  [index: number]: SpeechRecognitionResultLike
}

interface SpeechRecognitionEventLike {
  readonly results: SpeechRecognitionResultListLike
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string
}

export interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null
}

export type VoiceErrorCode = 'not-allowed' | 'no-speech' | 'generic'

export interface UseVoiceInputOptions {
  onTranscript: (text: string) => void
  onFinalTranscript?: (text: string) => void
}

export interface UseVoiceInputReturn {
  isSupported: boolean
  isListening: boolean
  errorCode: VoiceErrorCode | null
  toggleListening: () => void
  stopListening: () => void
}

/**
 * Browser-only speech-to-text hook using the Web Speech API (`en-IN` / `hi-IN`).
 * Audio is processed by the browser and never sent to backend endpoints.
 */
export function useVoiceInput({
  onTranscript,
  onFinalTranscript,
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const language = useUiStore((s) => s.language)
  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null)
  const lastTranscriptRef = React.useRef<string>('')
  const finalDispatchedRef = React.useRef<boolean>(false)

  const onTranscriptRef = React.useRef(onTranscript)
  const onFinalRef = React.useRef(onFinalTranscript)

  React.useEffect(() => {
    onTranscriptRef.current = onTranscript
  }, [onTranscript])

  React.useEffect(() => {
    onFinalRef.current = onFinalTranscript
  }, [onFinalTranscript])

  const isSupported = React.useMemo(() => getSpeechRecognitionCtor() !== null, [])
  const [isListening, setIsListening] = React.useState(false)
  const [errorCode, setErrorCode] = React.useState<VoiceErrorCode | null>(null)

  const stopListening = React.useCallback(() => {
    const active = recognitionRef.current
    if (!active) return
    try {
      active.stop()
    } catch {
      // Ignore InvalidStateError if already stopped
    }
  }, [])

  React.useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort()
      } catch {
        // Ignore teardown abort errors
      }
      recognitionRef.current = null
    }
  }, [])

  const toggleListening = React.useCallback(() => {
    if (isListening) {
      stopListening()
      return
    }

    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) return

    setErrorCode(null)
    lastTranscriptRef.current = ''
    finalDispatchedRef.current = false

    const recognition = new Ctor()
    recognition.lang = language === 'hi' ? 'hi-IN' : 'en-IN'
    recognition.continuous = false
    recognition.interimResults = true

    recognition.onstart = () => {
      setIsListening(true)
    }

    recognition.onresult = (event) => {
      const chunks: string[] = []
      let hasFinal = false

      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i]
        if (result.length > 0) {
          chunks.push(result[0].transcript)
        }
        if (result.isFinal) {
          hasFinal = true
        }
      }

      const combined = chunks.join(' ').trim()
      if (!combined) return

      lastTranscriptRef.current = combined
      onTranscriptRef.current(combined)

      if (hasFinal && !finalDispatchedRef.current) {
        finalDispatchedRef.current = true
        onFinalRef.current?.(combined)
      }
    }

    recognition.onerror = (event) => {
      if (event.error === 'aborted') {
        setIsListening(false)
        return
      }
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setErrorCode('not-allowed')
      } else if (event.error === 'no-speech') {
        setErrorCode('no-speech')
      } else {
        setErrorCode('generic')
      }
      setIsListening(false)
    }

    recognition.onend = () => {
      setIsListening(false)
      if (lastTranscriptRef.current && !finalDispatchedRef.current) {
        finalDispatchedRef.current = true
        onFinalRef.current?.(lastTranscriptRef.current)
      }
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null
      }
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
    } catch {
      setErrorCode('generic')
      setIsListening(false)
      recognitionRef.current = null
    }
  }, [isListening, language, stopListening])

  return {
    isSupported,
    isListening,
    errorCode,
    toggleListening,
    stopListening,
  }
}
