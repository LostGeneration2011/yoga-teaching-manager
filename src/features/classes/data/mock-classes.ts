
import type { YogaClass } from "../types/class"

export const mockClasses: YogaClass[] = [
  {
    id: "class-001",
    name: "Power Yoga",
    type: "community",
    location: "Lumie Yoga Studio",
    duration: 60,
    pricePerSession: 150000,
    status: "active",
    notes: "Lớp Power Yoga cộng đồng",
    createdAt: "2026-11-01T08:00:00+07:00",
    updatedAt: "2026-11-01T08:00:00+07:00",
  },
  {
    id: "class-002",
    name: "Hatha Yoga",
    type: "community",
    location: "Lumie Yoga House",
    duration: 60,
    pricePerSession: 150000,
    status: "active",
    notes: "Lớp Hatha Yoga",
    createdAt: "2026-11-05T08:00:00+07:00",
    updatedAt: "2026-11-05T08:00:00+07:00",
  },
  {
    id: "class-003",
    name: "Yoga cá nhân",
    type: "private",
    location: "Theo địa điểm học viên",
    duration: 60,
    pricePerSession: 300000,
    status: "active",
    notes: "Lớp học riêng",
    createdAt: "2026-11-10T08:00:00+07:00",
    updatedAt: "2026-11-10T08:00:00+07:00",
  },
]
