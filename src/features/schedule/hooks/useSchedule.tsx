import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react"
import type { TeachingSession } from "../types/schedule"
import { supabase } from "../../../lib/supabase"

export type SessionFormData = Omit<
  TeachingSession,
  "id" | "createdAt" | "updatedAt"
>

interface DatabaseTeachingSession {
  id: string
  user_id: string
  class_id: string
  class_name: string
  location: string
  session_date: string
  start_time: string
  end_time: string
  reminder_minutes: number
  status: TeachingSession["status"]
  notes: string
  created_at: string
  updated_at: string
}

interface ScheduleContextType {
  sessions: TeachingSession[]
  loading: boolean
  error: string | null
  reloadSessions: () => Promise<void>
  addSession: (form: SessionFormData) => Promise<TeachingSession>
  copySessions: (forms: SessionFormData[]) => Promise<TeachingSession[]>
  updateSession: (
    id: string,
    form: SessionFormData,
  ) => Promise<TeachingSession>
  deleteSession: (id: string) => Promise<void>
  updateReminder: (
    id: string,
    minutes: number,
  ) => Promise<TeachingSession>
}

const ScheduleContext = createContext<
  ScheduleContextType | undefined
>(undefined)

function mapDatabaseSession(
  row: DatabaseTeachingSession,
): TeachingSession {
  return {
    id: row.id,
    classId: row.class_id,
    className: row.class_name,
    location: row.location,
    date: row.session_date,
    startTime: row.start_time.slice(0, 5),
    endTime: row.end_time.slice(0, 5),
    reminderMinutes: Number(row.reminder_minutes),
    status: row.status,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }

  return "Đã xảy ra lỗi không xác định."
}

async function fetchSessionsFromSupabase(): Promise<
  TeachingSession[]
> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) throw userError
  if (!user) return []

  const { data, error } = await supabase
    .from("teaching_sessions")
    .select("*")
    .order("session_date", { ascending: true })
    .order("start_time", { ascending: true })

  if (error) throw error

  return (data as DatabaseTeachingSession[]).map(
    mapDatabaseSession,
  )
}

interface ScheduleProviderProps {
  children: ReactNode
}

export function ScheduleProvider({
  children,
}: ScheduleProviderProps) {
  const [sessions, setSessions] = useState<TeachingSession[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reloadSessions = useCallback(async () => {
    try {
      const result = await fetchSessionsFromSupabase()
      setSessions(result)
      setError(null)
    } catch (err) {
      console.error("Lỗi tải lịch dạy:", err)
      setError(getErrorMessage(err))
      throw err
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    async function initializeSessions() {
      try {
        const result = await fetchSessionsFromSupabase()

        if (active) {
          setSessions(result)
          setError(null)
        }
      } catch (err) {
        console.error("Lỗi tải lịch dạy:", err)

        if (active) {
          setError(getErrorMessage(err))
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void initializeSessions()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        setSessions([])
        setError(null)
        setLoading(false)
        return
      }

      if (
        event === "SIGNED_IN" ||
        event === "TOKEN_REFRESHED" ||
        event === "USER_UPDATED"
      ) {
        queueMicrotask(() => {
          if (active) {
            void reloadSessions()
          }
        })
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [reloadSessions])

  const addSession = async (
    form: SessionFormData,
  ): Promise<TeachingSession> => {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError) throw userError
    if (!user) {
      throw new Error("Phiên đăng nhập đã hết hạn.")
    }

    const { data, error: insertError } = await supabase
      .from("teaching_sessions")
      .insert({
        user_id: user.id,
        class_id: form.classId,
        class_name: form.className,
        location: form.location,
        session_date: form.date,
        start_time: form.startTime,
        end_time: form.endTime,
        reminder_minutes: form.reminderMinutes,
        status: form.status,
        notes: form.notes.trim(),
      })
      .select("*")
      .single()

    if (insertError) throw insertError

    const newSession = mapDatabaseSession(
      data as DatabaseTeachingSession,
    )

    setSessions((current) =>
      [...current, newSession].sort((a, b) => {
        const dateCompare = a.date.localeCompare(b.date)
        return dateCompare || a.startTime.localeCompare(b.startTime)
      }),
    )

    setError(null)
    return newSession
  }

  const copySessions = async (
    forms: SessionFormData[],
  ): Promise<TeachingSession[]> => {
    if (forms.length === 0) return []

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError) throw userError
    if (!user) {
      throw new Error("Phiên đăng nhập đã hết hạn.")
    }

    // user_id luôn lấy từ phiên Supabase hiện tại, không lấy từ lịch nguồn.
    // Insert theo lô để các trigger thu nhập và thông báo tự chạy cho từng lịch mới.
    const rows = forms.map((form) => ({
      user_id: user.id,
      class_id: form.classId || null,
      class_name: form.className,
      location: form.location,
      session_date: form.date,
      start_time: form.startTime,
      end_time: form.endTime,
      reminder_minutes: form.reminderMinutes,
      status: "scheduled" as const,
      notes: form.notes.trim(),
    }))

    const { data, error: insertError } = await supabase
      .from("teaching_sessions")
      .insert(rows)
      .select("*")

    if (insertError) throw insertError

    const createdSessions = (data as DatabaseTeachingSession[]).map(
      mapDatabaseSession,
    )

    setSessions((current) =>
      [...current, ...createdSessions].sort((a, b) => {
        const dateCompare = a.date.localeCompare(b.date)
        return dateCompare || a.startTime.localeCompare(b.startTime)
      }),
    )

    setError(null)
    return createdSessions
  }

  const updateSession = async (
    id: string,
    form: SessionFormData,
  ): Promise<TeachingSession> => {
    const { data, error: updateError } = await supabase
      .from("teaching_sessions")
      .update({
        class_id: form.classId,
        class_name: form.className,
        location: form.location,
        session_date: form.date,
        start_time: form.startTime,
        end_time: form.endTime,
        reminder_minutes: form.reminderMinutes,
        status: form.status,
        notes: form.notes.trim(),
      })
      .eq("id", id)
      .select("*")
      .single()

    if (updateError) throw updateError

    const updatedSession = mapDatabaseSession(
      data as DatabaseTeachingSession,
    )

    setSessions((current) =>
      current.map((session) =>
        session.id === id ? updatedSession : session,
      ),
    )

    setError(null)
    return updatedSession
  }

  const deleteSession = async (id: string): Promise<void> => {
    const { error: deleteError } = await supabase
      .from("teaching_sessions")
      .delete()
      .eq("id", id)

    if (deleteError) throw deleteError

    setSessions((current) =>
      current.filter((session) => session.id !== id),
    )

    setError(null)
  }

  const updateReminder = async (
    id: string,
    minutes: number,
  ): Promise<TeachingSession> => {
    const { data, error: updateError } = await supabase
      .from("teaching_sessions")
      .update({ reminder_minutes: minutes })
      .eq("id", id)
      .select("*")
      .single()

    if (updateError) throw updateError

    const updatedSession = mapDatabaseSession(
      data as DatabaseTeachingSession,
    )

    setSessions((current) =>
      current.map((session) =>
        session.id === id ? updatedSession : session,
      ),
    )

    setError(null)
    return updatedSession
  }

  return (
    <ScheduleContext.Provider
      value={{
        sessions,
        loading,
        error,
        reloadSessions,
        addSession,
        copySessions,
        updateSession,
        deleteSession,
        updateReminder,
      }}
    >
      {children}
    </ScheduleContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSchedule() {
  const context = useContext(ScheduleContext)

  if (!context) {
    throw new Error(
      "useSchedule phải được sử dụng bên trong ScheduleProvider",
    )
  }

  return context
}
