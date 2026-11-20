export type ClassType =
  | "community"
  | "private"
  | "online"

export type ClassStatus =
  | "active"
  | "paused"
  | "completed"

export interface YogaClass {
  id: string
  name: string
  type: ClassType
  location: string
  duration: number
  pricePerSession: number
  startDate: string
  status: ClassStatus
  notes: string
  createdAt: string
  updatedAt: string
}
