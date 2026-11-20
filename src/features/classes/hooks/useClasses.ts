import { useEffect, useState } from "react"
import type { YogaClass } from "../types/class"
import { mockClasses } from "../data/mock-classes"

const STORAGE_KEY = "yoga-teaching-manager-classes"

function isValidClass(value: unknown): value is YogaClass {
  if (!value || typeof value !== "object") return false

  const item = value as Record<string, unknown>

  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    ["community", "private", "online"].includes(String(item.type)) &&
    typeof item.location === "string" &&
    typeof item.duration === "number" &&
    typeof item.pricePerSession === "number" &&
    typeof item.startDate === "string" &&
    ["active", "paused", "completed"].includes(String(item.status)) &&
    typeof item.notes === "string" &&
    typeof item.createdAt === "string" &&
    typeof item.updatedAt === "string"
  )
}

function loadClasses(): YogaClass[] {
  try {
    const savedData = localStorage.getItem(STORAGE_KEY)

    if (savedData === null) {
      return mockClasses
    }

    const parsed: unknown = JSON.parse(savedData)

    if (Array.isArray(parsed) && parsed.every(isValidClass)) {
      return parsed
    }

    console.warn("Du lieu lop hoc khong hop le. Su dung du lieu mau.")
    return mockClasses
  } catch (error) {
    console.error("Khong the doc du lieu lop hoc:", error)
    return mockClasses
  }
}

export function useClasses() {
  const [classes, setClasses] = useState<YogaClass[]>(loadClasses)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(classes))
    } catch (error) {
      console.error("Khong the luu du lieu lop hoc:", error)
    }
  }, [classes])

  return { classes, setClasses }
}