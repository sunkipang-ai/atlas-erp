export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

async function parseError(res: Response) {
  let message = `요청을 처리하지 못했습니다. (HTTP ${res.status})`
  try {
    const body = await res.json()
    if (typeof body.detail === 'string') message = body.detail
    else if (Array.isArray(body.detail)) message = '요청 값이 올바르지 않습니다.'
  } catch {
    /* 본문 없음 */
  }
  return new ApiError(res.status, message)
}

let onUnauthorized: (() => void) | null = null
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      credentials: 'same-origin',
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    })
  } catch {
    throw new ApiError(0, '서버에 연결할 수 없습니다. 백엔드 실행 상태를 확인해 주세요.')
  }
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/api/auth/')) onUnauthorized?.()
    throw await parseError(res)
  }
  return res.json() as Promise<T>
}

/** 서버가 생성한 파일을 받아 브라우저 다운로드를 실행한다. */
export async function downloadFile(path: string) {
  let res: Response
  try {
    res = await fetch(path, { credentials: 'same-origin' })
  } catch {
    throw new ApiError(0, '서버에 연결할 수 없습니다.')
  }
  if (!res.ok) {
    if (res.status === 401) onUnauthorized?.()
    throw await parseError(res)
  }
  const filename = filenameFromDisposition(res.headers.get('Content-Disposition')) ?? 'download.xlsx'
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
  return {
    filename,
    size: blob.size,
    exportId: Number(res.headers.get('X-Export-Id') ?? 0),
    rowCount: Number(res.headers.get('X-Row-Count') ?? 0),
  }
}

function filenameFromDisposition(header: string | null) {
  if (!header) return null
  const star = /filename\*=UTF-8''([^;]+)/i.exec(header)
  if (star) return decodeURIComponent(star[1])
  const plain = /filename="?([^";]+)"?/i.exec(header)
  return plain ? plain[1] : null
}
