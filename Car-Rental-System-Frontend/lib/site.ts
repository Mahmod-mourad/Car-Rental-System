export const SITE = {
  phone: "+966 50 123 4567",
  email: "info@carrental.sa",
  branches: {
    riyadh: { phone: "+966 11 123 4567", email: "riyadh@carrental.sa" },
    jeddah: { phone: "+966 12 123 4567", email: "jeddah@carrental.sa" },
    dammam: { phone: "+966 13 123 4567", email: "dammam@carrental.sa" },
  },
} as const

export function telHref(phone: string): string {
  return `tel:${phone.replace(/\s/g, "")}`
}
