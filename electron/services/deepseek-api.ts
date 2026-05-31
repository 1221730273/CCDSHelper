const DEEPSEEK_API = 'https://api.deepseek.com'

export interface DeepSeekModel {
  id: string
  object: string
}

export interface DeepSeekBalance {
  is_available: boolean
  balance_infos: {
    currency: string
    total_balance: string
    granted_balance: string
    topped_up_balance: string
  }[]
}

/** 获取模型列表 */
export async function fetchModels(apiKey: string): Promise<DeepSeekModel[]> {
  const response = await fetch(`${DEEPSEEK_API}/models`, {
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    }
  })

  if (!response.ok) {
    const text = await response.text()
    let msg = text
    try { const j = JSON.parse(text); if (j.error?.message) msg = j.error.message } catch {}
    throw new Error(`获取模型列表失败 (${response.status}): ${msg}`)
  }

  const data = await response.json()
  return data.data || []
}

/** 获取账户余额 */
export async function fetchBalance(apiKey: string): Promise<DeepSeekBalance> {
  const response = await fetch(`${DEEPSEEK_API}/user/balance`, {
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Accept': 'application/json'
    }
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`查询余额失败 (${response.status}): ${text}`)
  }

  return await response.json()
}
