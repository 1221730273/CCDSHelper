import React, { createContext, useContext, useReducer, useEffect } from 'react'

interface AppState {
  apiKey: string
  model: string
  baseUrl: string
  claudeInstalled: boolean
  userName: string
  claudeDir: string
  projectsDir: string
  loading: boolean
}

type Action =
  | { type: 'SET_CONFIG'; payload: Partial<AppState> }
  | { type: 'SET_LOADING'; payload: boolean }

const initialState: AppState = {
  apiKey: '',
  model: '',
  baseUrl: 'https://api.deepseek.com/anthropic',
  claudeInstalled: false,
  userName: '',
  claudeDir: '',
  projectsDir: '',
  loading: true
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_CONFIG':
      return { ...state, ...action.payload }
    case 'SET_LOADING':
      return { ...state, loading: action.payload }
    default:
      return state
  }
}

const AppContext = createContext<{
  state: AppState
  dispatch: React.Dispatch<Action>
}>({ state: initialState, dispatch: () => {} })

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState)

  useEffect(() => {
    async function init() {
      try {
        if (!window.electronAPI) {
          dispatch({ type: 'SET_LOADING', payload: false })
          return
        }

        const [claudeResult, modelResult, apiKeyResult] = await Promise.all([
          window.electronAPI.detectClaude(),
          window.electronAPI.getCurrentModel(),
          window.electronAPI.getApiKey()
        ])

        dispatch({
          type: 'SET_CONFIG',
          payload: {
            claudeInstalled: claudeResult.installed,
            claudeDir: claudeResult.claudeDir,
            projectsDir: claudeResult.projectsDir,
            userName: claudeResult.userName,
            model: modelResult.success ? modelResult.model || '' : '',
            baseUrl: modelResult.success ? modelResult.baseUrl || 'https://api.deepseek.com/anthropic' : 'https://api.deepseek.com/anthropic',
            apiKey: apiKeyResult.success ? apiKeyResult.key || '' : '',
            loading: false
          }
        })
      } catch {
        dispatch({ type: 'SET_LOADING', payload: false })
      }
    }

    init()
  }, [])

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  )
}

export function useAppContext() {
  return useContext(AppContext)
}
