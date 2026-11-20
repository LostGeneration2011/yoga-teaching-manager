
import { useState } from "react"
import type { TeachingSession } from "../types/schedule"

const STORAGE_KEY = "yoga-teaching-manager-schedule"

function loadSchedule(): TeachingSession[] {
  try {
    const storedData = localStorage.getItem(STORAGE_KEY)

    if (!storedData) {
      return []
    }

    const parsedData: unknown = JSON.parse(storedData)

    if (!Array.isArray(parsedData)) {
      return []
    }

    return parsedData as TeachingSession[]
  } catch (error) {
    console.error("Không thể đọc dữ liệu lịch dạy:", error)
    return []
  }
}

export function useSchedule() {
  const [sessions, setSessions] = useState<TeachingSession[]>(loadSchedule)

  function updateSessions(
    updater:
      | TeachingSession[]
      | ((previous: TeachingSession[]) => TeachingSession[])
  ) {
    setSessions((previous) => {
      const next =
        typeof updater === "function" ? updater(previous) : updater

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch (error) {
        console.error("Không thể lưu dữ liệu lịch dạy:", error)
      }

      return next
    })
  }

  return {
    sessions,
    setSessions: updateSessions,
  }
}
