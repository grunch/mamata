// Registro de proveedores de gift cards. No tiene datos sensibles: vive en el código.
// Para sumar un proveedor alcanza con agregar una entrada acá.
import type { GiftCard } from './model.ts'

export interface Provider {
  id: string
  name: string
  color: string
  // Dominio de la página de saldo: se reconoce el proveedor por el link y se muestra en la explicación.
  host: string
  // Cómo es el código de canje de este proveedor.
  codePattern: RegExp
  // Arma el link de "Consultar saldo" a partir del código.
  balanceUrl: (code: string) => string
  // Saca el código de un link de "Consultar saldo" (ya se comprobó que es de este dominio).
  codeFromUrl: (url: URL) => string | null
  // La página no toma el código del link y hay que escribirlo a mano: la app lo copia al
  // portapapeles antes de abrirla para que solo haya que pegarlo.
  pageAsksForCode: boolean
}

const OH_CODE = /^\d{16}$/
// Okyapp usa un código cifrado (letras, números y + / = de base64) después de "?=".
const OKYAPP_CODE = /^[A-Za-z0-9+/=_-]{8,512}$/

export const PROVIDERS: Record<string, Provider> = {
  ohgiftcard: {
    id: 'ohgiftcard',
    name: 'oh! Gift Card',
    color: '#471e90',
    host: 'tienda.ohgiftcard.com.ar',
    codePattern: OH_CODE,
    balanceUrl: (code) => `https://tienda.ohgiftcard.com.ar/redeem?redeemCode=${encodeURIComponent(code)}`,
    codeFromUrl: (url) => url.searchParams.get('redeemCode'),
    // La página recibe ?redeemCode= pero solo lo borra de la dirección: el campo arranca vacío.
    pageAsksForCode: true,
  },
  okyapp: {
    id: 'okyapp',
    name: 'Okyapp',
    color: '#0b6e4f',
    host: 'canjea.okyapp.com',
    codePattern: OKYAPP_CODE,
    // El código va tal cual: el patrón ya garantiza que no tiene caracteres que rompan el link.
    balanceUrl: (code) => `https://canjea.okyapp.com/vouchers/?=${code}`,
    // Se lee el texto crudo: searchParams convertiría los "+" en espacios.
    codeFromUrl: (url) => (url.search.startsWith('?=') ? url.search.slice(2) : null),
    pageAsksForCode: false,
  },
}

export function balanceUrl(card: GiftCard): string | null {
  const provider = PROVIDERS[card.providerId]
  if (!provider) return null
  return provider.balanceUrl(card.redeemCode)
}

// Si la página de saldo de esta tarjeta pide el número a mano (y por eso la app lo copia).
export function pageAsksForCode(card: GiftCard): boolean {
  return PROVIDERS[card.providerId]?.pageAsksForCode ?? false
}

export interface ParsedCard {
  providerId: string
  redeemCode: string
}

// Acepta el link de "Consultar saldo" de cualquier proveedor (y entonces el proveedor sale del
// link) o el código suelto del proveedor elegido (en oh! Gift Card, con o sin espacios).
export function parseCardInput(input: string, selectedProviderId: string): ParsedCard | null {
  const trimmed = input.trim()

  let url: URL | null = null
  try {
    url = new URL(trimmed)
  } catch {
    url = null
  }
  if (url) {
    const provider = Object.values(PROVIDERS).find((p) => p.host === url.hostname)
    if (!provider) return null
    const code = provider.codeFromUrl(url)
    return code && provider.codePattern.test(code) ? { providerId: provider.id, redeemCode: code } : null
  }

  const provider = PROVIDERS[selectedProviderId]
  if (!provider) return null
  const code = trimmed.replace(/\s+/g, '')
  return provider.codePattern.test(code) ? { providerId: provider.id, redeemCode: code } : null
}
