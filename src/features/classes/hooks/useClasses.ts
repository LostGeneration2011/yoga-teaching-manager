
import { useCallback, useEffect, useState } from "react"
import type { YogaClass } from "../types/class"
import { supabase } from "../../../lib/supabase"

export type ClassFormData = Omit<
  YogaClass,
  "id" | "createdAt" | "updatedAt"
>

interface DatabaseYogaClass {
  id: string
  user_id: string
  name: string
  type: YogaClass["type"]
  location: string
  duration: number
  price_per_session: number
  start_date: string
  status: YogaClass["status"]
  notes: string
  created_at: string
  updated_at: string
}

function mapDatabaseClass(row: DatabaseYogaClass): YogaClass {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    location: row.location,
    duration: Number(row.duration),
    pricePerSession: Number(row.price_per_session),
    startDate: row.start_date,
    status: row.status,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return "Đã xảy ra lỗi không xác định."
}

// Chỉ truy vấn dữ liệu, không cập nhật React state.
async function fetchClassesFromSupabase(): Promise<YogaClass[]> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) throw userError

  if (!user) return []

  const { data, error } = await supabase
    .from("yoga_classes")
    .select("*")
    .order("created_at", { ascending: false })

  if (error) throw error

  return (data as DatabaseYogaClass[]).map(mapDatabaseClass)
}

export function useClasses() {
  const [classes, setClasses] = useState<YogaClass[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Tải dữ liệu lần đầu.
  useEffect(() => {
    let active = true

    async function initializeClasses() {
      try {
        const result = await fetchClassesFromSupabase()

        if (active) {
          setClasses(result)
          setError(null)
        }
      } catch (err) {
        console.error("Lỗi tải danh sách lớp học:", err)

        if (active) {
          setError(getErrorMessage(err))
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void initializeClasses()

    return () => {
      active = false
    }
  }, [])

  // Tải lại dữ liệu khi người dùng yêu cầu.
  const reloadClasses = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const result = await fetchClassesFromSupabase()
      setClasses(result)
    } catch (err) {
      console.error("Lỗi tải danh sách lớp học:", err)
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  // Thêm lớp học.
  const addClass = async (
    form: ClassFormData,
  ): Promise<YogaClass> => {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError) throw userError
    if (!user) throw new Error("Phiên đăng nhập đã hết hạn.")

    const { data, error: insertError } = await supabase
      .from("yoga_classes")
      .insert({
        user_id: user.id,
        name: form.name.trim(),
        type: form.type,
        location: form.location.trim(),
        duration: form.duration,
        price_per_session: form.pricePerSession,
        start_date: form.startDate,
        status: form.status,
        notes: form.notes.trim(),
      })
      .select("*")
      .single()

    if (insertError) throw insertError

    const newClass = mapDatabaseClass(data as DatabaseYogaClass)

    setClasses((current) => [newClass, ...current])

    return newClass
  }

  // Cập nhật lớp học.
  const updateClass = async (
    id: string,
    form: ClassFormData,
  ): Promise<YogaClass> => {
    const { data, error: updateError } = await supabase
      .from("yoga_classes")
      .update({
        name: form.name.trim(),
        type: form.type,
        location: form.location.trim(),
        duration: form.duration,
        price_per_session: form.pricePerSession,
        start_date: form.startDate,
        status: form.status,
        notes: form.notes.trim(),
      })
      .eq("id", id)
      .select("*")
      .single()

    if (updateError) throw updateError

    const updatedClass = mapDatabaseClass(data as DatabaseYogaClass)

    setClasses((current) =>
      current.map((item) =>
        item.id === id ? updatedClass : item,
      ),
    )

    return updatedClass
  }

  // Xóa lớp học.
  const deleteClass = async (id: string): Promise<void> => {
    const { error: deleteError } = await supabase
      .from("yoga_classes")
      .delete()
      .eq("id", id)

    if (deleteError) {
      if (deleteError.code === "23503") {
        throw new Error(
          "Không thể xóa lớp này vì đang có lịch dạy liên kết. Hãy xử lý các lịch dạy trước.",
        )
      }

      throw deleteError
    }

    setClasses((current) =>
      current.filter((item) => item.id !== id),
    )
  }

  return {
    classes,
    loading,
    error,
    reloadClasses,
    addClass,
    updateClass,
    deleteClass,
  }
}
