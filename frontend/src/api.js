const API_BASE = 'http://localhost:5000/api'

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  })

  const contentType = response.headers.get('content-type') || ''
  const isJson = contentType.includes('application/json')
  const data = isJson ? await response.json() : await response.text()

  if (!response.ok) {
    const message = typeof data === 'string' ? data : data?.message || 'Request failed.'
    throw new Error(message)
  }

  return data
}

export function healthCheck() {
  return request('/health')
}

export function registerUser(payload) {
  return request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function loginUser(payload) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function fetchUsers(params = {}) {
  const query = new URLSearchParams(params).toString()
  return request(`/users${query ? `?${query}` : ''}`)
}

export function fetchRequests(params = {}) {
  const query = new URLSearchParams(params).toString()
  return request(`/requests${query ? `?${query}` : ''}`)
}

export function createRequest(payload) {
  return request('/requests', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function deleteRequest(id) {
  return request(`/requests/${id}`, {
    method: 'DELETE'
  })
}
