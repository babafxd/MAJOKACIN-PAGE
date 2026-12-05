/**
 * Cliente HTTP ligero basado en fetch con manejo tipado de errores y timeout.
 */

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN_ERROR', isTimeout = false, isNetworkError = false, details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.isTimeout = isTimeout;
    this.isNetworkError = isNetworkError;
    this.details = details;
  }
}

function buildUrl(baseUrl, path, params = {}) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const fullBase = baseUrl ? `${baseUrl}${normalizedPath}` : normalizedPath;
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });

  const queryString = searchParams.toString();
  return queryString ? `${fullBase}?${queryString}` : fullBase;
}

export async function httpGet(urlOrPath, { baseUrl = '', params = {}, headers = {}, timeoutMs = 8500, signal } = {}) {
  const controller = new AbortController();
  let timedOut = false;

  const timerId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const abortFromExternal = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timerId);
      throw new ApiError('La solicitud fue cancelada.', { code: 'ABORTED' });
    }
    signal.addEventListener('abort', abortFromExternal, { once: true });
  }

  const requestUrl = buildUrl(baseUrl, urlOrPath, params);

  try {
    const response = await fetch(requestUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...headers
      },
      signal: controller.signal
    });

    let payload = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      payload = await response.json();
    } else {
      const rawText = await response.text();
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = { raw: rawText };
      }
    }

    if (!response.ok || (payload && payload.success === false)) {
      throw new ApiError(
        payload?.error || payload?.message || `Error al consultar el catálogo (HTTP ${response.status}).`,
        {
          status: response.status,
          code: payload?.code || `HTTP_${response.status}`,
          details: payload
        }
      );
    }

    return payload;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }

    if (err?.name === 'AbortError') {
      if (timedOut) {
        throw new ApiError('El servidor de catálogo tardó demasiado en responder.', {
          code: 'TIMEOUT',
          isTimeout: true
        });
      }
      throw new ApiError('La consulta fue cancelada.', { code: 'ABORTED' });
    }

    throw new ApiError('No se pudo conectar con el servicio de catálogo. Verifica tu conexión.', {
      code: 'NETWORK_ERROR',
      isNetworkError: true,
      details: err
    });
  } finally {
    clearTimeout(timerId);
    if (signal) {
      signal.removeEventListener('abort', abortFromExternal);
    }
  }
}
