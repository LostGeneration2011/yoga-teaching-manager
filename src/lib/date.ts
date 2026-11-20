
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'

export const formatDate = (date: Date) => {
  return format(date, 'dd/MM/yyyy', {
    locale: vi,
  })
}

export const formatTime = (date: Date) => {
  return format(date, 'HH:mm', {
    locale: vi,
  })
}

export const formatVietnameseDate = (date: Date) => {
  return format(date, "EEEE, dd 'tháng' MM, yyyy", {
    locale: vi,
  })
}
