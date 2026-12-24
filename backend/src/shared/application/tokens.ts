function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

export function tokenAleatorio() {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)))
}

export async function desafioPkce(verificador: string) {
  return base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador))))
}
