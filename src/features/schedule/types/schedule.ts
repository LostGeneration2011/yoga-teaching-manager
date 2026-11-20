
export type ScheduleStatus = "scheduled" | "completed" | "cancelled"

export interface TeachingSession {
  id: string
  classId: string
  className: string
  location: string
  date: string
  startTime: string
  endTime: string
  reminderMinutes: number
  status: ScheduleStatus
  notes: string
  createdAt: string
  updatedAt: string
}
