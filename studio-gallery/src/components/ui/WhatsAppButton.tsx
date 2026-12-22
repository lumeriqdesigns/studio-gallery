/** Opens WhatsApp with the message ready. Nigerian numbers starting with 0 get the 234 code. */
export function WhatsAppButton({ phone, message }: { phone?: string | null; message: string }) {
  let number = (phone || '').replace(/\D/g, '')
  if (number.length === 11 && number.startsWith('0')) number = `234${number.slice(1)}`
  return (
    <a
      href={`https://wa.me/${number}?text=${encodeURIComponent(message)}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center rounded-lg bg-green-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-800"
    >
      Share on WhatsApp
    </a>
  )
}
