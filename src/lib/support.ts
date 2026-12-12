export const supportWhatsApp = "6285213232631";

export function whatsAppLink(phone: string, message: string) {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
